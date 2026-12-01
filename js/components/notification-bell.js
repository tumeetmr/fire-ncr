import { get, request } from "../services/api-client.js";
import { trapFocus } from "./focus-trap.js";
import { el } from "../utils/dom.js";
import { ncrDetailsUrl, ncrEditUrl } from "../utils/paths.js";
import { stagesForUser } from "../utils/workflow.js";

export function setNotificationCount(button, count) {
    button.querySelector(".icon-btn__badge")?.remove();
    button.setAttribute("aria-label", count > 0 ? `Notifications, ${count} new` : "Notifications");

    if (count > 0) {
        const badge = document.createElement("span");
        badge.className = "icon-btn__badge";
        badge.setAttribute("aria-hidden", "true");
        badge.textContent = count > 9 ? "9+" : String(count);
        button.append(badge);
    }
}

const RELATIVE_TIME = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const TIME_UNITS = [
    ["year", 365 * 24 * 60 * 60],
    ["month", 30 * 24 * 60 * 60],
    ["week", 7 * 24 * 60 * 60],
    ["day", 24 * 60 * 60],
    ["hour", 60 * 60],
    ["minute", 60],
    ["second", 1]
];

function timeAgo(value) {
    const timestamp = new Date(value).getTime();
    if (!Number.isFinite(timestamp)) return "Recently";

    const seconds = Math.round((timestamp - Date.now()) / 1000);
    for (const [unit, size] of TIME_UNITS) {
        if (Math.abs(seconds) >= size || unit === "second") {
            return RELATIVE_TIME.format(Math.round(seconds / size), unit);
        }
    }
    return "Recently";
}


function setPanelMessage(panel, message, state = "info") {
    const content = panel.querySelector("[data-notification-content]");
    const notice = el("p", `notification-panel__message notification-panel__message--${state}`, message);
    notice.setAttribute("role", state === "error" ? "alert" : "status");
    content.replaceChildren(notice);
}

// An NCR waiting for the user's section opens where they fill it in; any other NCR opens on its details page
function noticeUrl(notice, user) {
    const { Id, ncrStage, ncrStatus } = notice.ncr;
    const waitingForUser = ncrStatus === "Active" && stagesForUser(user).includes(ncrStage);
    return waitingForUser ? ncrEditUrl(Id) : ncrDetailsUrl(Id);
}

function renderNotices(panel, notices, onChoose, groups, user) {
    const content = panel.querySelector("[data-notification-content]");
    if (!notices.length) {
        setPanelMessage(panel, `Nothing waiting for ${groups.join(" or ")}.`, "empty");
        return;
    }

    const list = el("ul", "notification-panel__list");
    list.setAttribute("aria-label", "Unread notifications");

    for (const notice of notices) {
        const item = el("li", "notification-panel__item");
        const link = el("a", "notification-panel__link");
        link.href = noticeUrl(notice, user);
        link.dataset.notificationId = String(notice.Id);

        const message = el("span", "notification-panel__text", notice.notMessage);
        const meta = el("span", "notification-panel__meta");
        meta.append(
            el("span", "notification-panel__ncr", notice.ncr.ncrNumber),
            el("time", "notification-panel__time", timeAgo(notice.notCreatedAt))
        );
        const authorName = [notice.createdBy?.usrFirstName, notice.createdBy?.usrLastName].filter(Boolean).join(" ");
        if (authorName) meta.append(el("span", "notification-panel__author", `From ${authorName}`));

        link.append(message, meta);
        link.addEventListener("click", event => {
            event.preventDefault();
            onChoose(notice, link.href);
        });
        item.append(link);
        list.append(item);
    }

    content.replaceChildren(list);
}

async function fetchGroupNotices(groups) {
    const results = await Promise.allSettled(groups.map(async group => {
        const response = await get(`/api/notifications?group=${encodeURIComponent(group)}&unread=true`);
        if (!response.ok) throw new Error(response.errors?._form ?? `Could not load ${group} notifications.`);
        return response.data;
    }));

    const successful = results.filter(result => result.status === "fulfilled");
    if (!successful.length) {
        const failed = results.find(result => result.status === "rejected");
        throw failed?.reason ?? new Error("Could not load notifications.");
    }

    const noticesById = new Map();
    for (const result of successful) {
        for (const notice of result.value) noticesById.set(notice.Id, notice);
    }

    return [...noticesById.values()].sort(
        (a, b) => new Date(b.notCreatedAt).getTime() - new Date(a.notCreatedAt).getTime()
    );
}

export function initNotificationBell(shell, user) {
    const groups = [...new Set((user?.groups ?? []).filter(group => typeof group === "string" && group.trim()))];
    const root = shell.querySelector("[data-notification-root]");
    const button = root?.querySelector("[data-notifications]");
    const panel = root?.querySelector("[data-notification-panel]");
    if (!root || !button || !panel || !groups.length) return;

    let notices = [];
    let releaseFocus = null;
    let loading = false;

    async function refresh() {
        if (loading) return;
        loading = true;
        try {
            notices = await fetchGroupNotices(groups);
            setNotificationCount(button, notices.length);
            if (!panel.hidden) {
                const activeNoticeId = document.activeElement?.dataset?.notificationId;
                const closeWasFocused = document.activeElement?.hasAttribute("data-notification-close");
                renderNotices(panel, notices, chooseNotice, groups, user);
                if (activeNoticeId) {
                    panel.querySelector(`[data-notification-id="${CSS.escape(activeNoticeId)}"]`)?.focus();
                } else if (closeWasFocused) {
                    panel.querySelector("[data-notification-close]")?.focus();
                }
            }
        } catch (error) {
            console.error("Could not load notifications:", error);
            if (!panel.hidden) setPanelMessage(panel, "Notifications could not be loaded. Try again when the page regains focus.", "error");
        } finally {
            loading = false;
        }
    }

    function close() {
        if (panel.hidden) return;
        panel.hidden = true;
        button.setAttribute("aria-expanded", "false");
        releaseFocus?.();
        releaseFocus = null;
    }

    function open() {
        if (!panel.hidden) {
            close();
            return;
        }
        panel.hidden = false;
        button.setAttribute("aria-expanded", "true");
        renderNotices(panel, notices, chooseNotice, groups, user);
        releaseFocus = trapFocus(panel, {
            onEscape: close,
            initialFocus: panel.querySelector("[data-notification-close]"),
            returnFocusTo: button
        });
    }

    async function chooseNotice(notice, href) {
        const link = [...panel.querySelectorAll("[data-notification-id]")]
            .find(element => element.dataset.notificationId === String(notice.Id));
        if (link) link.setAttribute("aria-disabled", "true");
        const response = await request(`/api/notifications/${encodeURIComponent(notice.Id)}/read`, { method: "PATCH" });
        if (!response.ok) {
            if (link) link.removeAttribute("aria-disabled");
            setPanelMessage(panel, "This notification could not be marked as read. Please try again.", "error");
            return;
        }
        notices = notices.filter(item => item.Id !== notice.Id);
        setNotificationCount(button, notices.length);
        window.location.href = href;
    }

    button.addEventListener("click", open);
    panel.querySelector("[data-notification-close]").addEventListener("click", close);
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") refresh();
    });

    // The first fetch happens once after the signed-in user's groups are known.
    refresh();
}
