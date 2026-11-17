// Server-backed list shown when someone chooses New NCR while they have drafts.
// The one legacy localStorage draft is migrated to the server before the list loads.
import { openModal, closeModal } from "./modal.js";
import { readDraft, clearDraft, DRAFTS_CHANGED } from "./draft-autosave.js";
import { buildDraftRow } from "./draft-row.js";
import { iconHtml } from "../utils/icons.js";
import { createNcr, deleteNcr, listNcrs } from "../services/ncr-service.js";
import { NCR_CREATE_PATH } from "../utils/paths.js";

const EDIT_PATH = "/pages/ncr-edit.html";
let migrationPromise = null;

function errorText(response) {
    return Object.values(response?.errors ?? {}).join(" ") || "Please try again.";
}

// Move the pre-B19, single local draft to the server once. Keep the local copy
// if the server rejects it or cannot be reached, so the user's work is safe.
// The lock makes two open tabs take turns: the second one finds the local
// draft already cleared, so the server never gets a duplicate.
async function moveLegacyDraft() {
    const legacy = readDraft(null);
    if (!legacy) return { ok: true, migrated: false };

    const response = await createNcr({ ...legacy.data, draft: true });
    if (!response.ok) {
        // The server said the draft's values are not valid (not a network or sign-in problem):
        // retrying can never work, so the user may discard it or carry on with a new NCR
        const rejected = response.errors && !response.errors.network;
        return { ok: false, rejected, message: `Your saved browser draft could not be moved to the server. ${errorText(response)}${rejected ? " Starting a new NCR will discard it." : ""}` };
    }

    clearDraft(null);
    return { ok: true, migrated: true };
}

function announceDraftCount(count) {
    document.dispatchEvent(new CustomEvent(DRAFTS_CHANGED, { detail: { count } }));
}

function migrateLegacyDraft() {
    if (navigator.locks?.request) return navigator.locks.request("fire-ncr-draft-migration", moveLegacyDraft);
    return moveLegacyDraft();
}

async function getMyDrafts() {
    migrationPromise ??= migrateLegacyDraft();
    const migration = await migrationPromise;
    if (!migration.ok) {
        // Do not keep a failure: the next call tries the move again
        migrationPromise = null;
        return migration;
    }

    const response = await listNcrs({ draft: "mine" });
    if (!response.ok) return { ok: false, message: `Your drafts could not be loaded. ${errorText(response)}` };
    const drafts = Array.isArray(response.data) ? response.data : [];
    announceDraftCount(drafts.length);
    return { ok: true, drafts };
}

function makeButton(label, className, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = label;
    button.addEventListener("click", onClick);
    return button;
}

const INTRO_WITH_DRAFTS = "Choose a draft to continue, or start a new NCR.";
const INTRO_NO_DRAFTS = "You have no saved drafts. You can start a new NCR.";

// Fill the list with one draft-row per draft. After a delete the row is
// removed and focus moves on, so keyboard users are not dropped on the page.
function renderDraftRows(list, drafts, options) {
    const { onContinue, onChange, focusAfterEmpty, onDelete = deleteNcr } = options;
    list.replaceChildren();
    if (!drafts.length) {
        const empty = document.createElement("p");
        empty.className = "draft-list__empty";
        empty.textContent = "You do not have any saved drafts.";
        list.append(empty);
        return;
    }

    for (const draft of drafts) {
        list.append(buildDraftRow(draft, {
            onContinue: onContinue ?? (item => { window.location.href = `${EDIT_PATH}?id=${encodeURIComponent(item.Id)}`; }),
            onDelete: async item => {
                const response = await onDelete(item.Id);
                if (!response.ok) return { ok: false, message: errorText(response) };

                const index = drafts.findIndex(d => d.Id === item.Id);
                drafts.splice(index, 1);
                renderDraftRows(list, drafts, options);
                onChange(drafts.length);
                if (drafts.length) {
                    const next = list.children[Math.min(index, drafts.length - 1)];
                    next.querySelector("button")?.focus();
                } else {
                    focusAfterEmpty();
                }
                return { ok: true };
            }
        }));
    }
}

function buildDialog({ drafts = [], message = "", opener, onStartNew, onContinue, onDelete, onRetry, allowStartNew = true }) {
    const dialog = document.createElement("dialog");
    dialog.className = "modal";
    dialog.setAttribute("aria-labelledby", "draft-prompt-title");

    const panel = document.createElement("div");
    panel.className = "modal__panel";

    const header = document.createElement("header");
    header.className = "modal__head";
    const title = document.createElement("h2");
    title.className = "modal__title";
    title.id = "draft-prompt-title";
    title.textContent = "Your saved NCR drafts";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "icon-btn";
    close.setAttribute("data-modal-close", "");
    close.setAttribute("aria-label", "Close dialog");
    close.innerHTML = iconHtml("close");
    header.append(title, close);

    const body = document.createElement("div");
    body.className = "modal__body";
    const intro = document.createElement("p");
    intro.textContent = message || (drafts.length ? INTRO_WITH_DRAFTS : INTRO_NO_DRAFTS);
    body.append(intro);

    const list = document.createElement("div");
    list.className = "draft-list";
    body.append(list);

    const footer = document.createElement("footer");
    footer.className = "modal__foot";
    footer.append(makeButton("Cancel", "btn btn--secondary", () => dialog.close()));
    if (message && onRetry) footer.append(makeButton("Try again", "btn btn--secondary", onRetry));
    const startNewButton = allowStartNew ? makeButton("Start new NCR", "btn btn--primary", onStartNew) : null;
    if (startNewButton) footer.append(startNewButton);

    if (!message) {
        renderDraftRows(list, drafts, {
            onContinue,
            onDelete,
            onChange: count => {
                intro.textContent = count ? INTRO_WITH_DRAFTS : INTRO_NO_DRAFTS;
                // A demo (fake onDelete) must not change the real navigation
                if (!onDelete) announceDraftCount(count);
            },
            focusAfterEmpty: () => (startNewButton ?? close).focus()
        });
    }

    panel.append(header, body, footer);
    dialog.append(panel);
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    document.body.append(dialog);
    openModal(dialog, { opener });
    return dialog;
}

// onDelete(id) defaults to the server delete; the UI kit passes a fake one.
export function openDraftPrompt(drafts, { opener, onStartNew, onContinue, onDelete }) {
    return buildDialog({ drafts, opener, onStartNew, onContinue, onDelete });
}

function openDraftError(message, { opener, onStartNew, onRetry, allowStartNew }) {
    return buildDialog({ message, opener, onStartNew, onRetry, allowStartNew });
}

// Ask "Delete draft NCR 2026-012?" in the shared modal, then delete the draft on the server.
// For pages with no other modal open (the edit page and the dashboard). The list above keeps its
// own in-row confirm, because only one modal can be open at a time.
// Resolves to { cancelled: true }, { ok: true } or { ok: false, message }. A failure closes the
// modal first, so the caller's toast is not hidden behind it. onDelete(id) is replaceable for demos.
export function confirmDeleteDraft(ncr, { opener, onDelete = deleteNcr } = {}) {
    const label = `NCR ${ncr.ncrNumber ?? ncr.Id}`;

    return new Promise(resolve => {
        let pending = null;

        const dialog = document.createElement("dialog");
        dialog.className = "modal";
        dialog.setAttribute("aria-labelledby", "delete-draft-title");
        dialog.setAttribute("aria-describedby", "delete-draft-text");

        const panel = document.createElement("div");
        panel.className = "modal__panel";

        const header = document.createElement("header");
        header.className = "modal__head";
        const title = document.createElement("h2");
        title.className = "modal__title";
        title.id = "delete-draft-title";
        title.textContent = `Delete draft ${label}?`;
        header.append(title);

        const body = document.createElement("div");
        body.className = "modal__body";
        const text = document.createElement("p");
        text.id = "delete-draft-text";
        text.textContent = "This cannot be undone. Attachments are removed too.";
        body.append(text);

        // Keep draft is the safe default: focus starts there
        const keep = makeButton("Keep draft", "btn btn--secondary", () => {});
        keep.setAttribute("data-modal-close", "");
        keep.setAttribute("autofocus", "");
        const confirm = makeButton("Delete draft", "btn btn--danger", async () => {
            keep.disabled = true;
            confirm.disabled = true;
            pending = onDelete(ncr.Id).then(response =>
                response.ok ? { ok: true } : { ok: false, message: errorText(response) });
            await pending;
            closeModal();
        });

        const footer = document.createElement("footer");
        footer.className = "modal__foot";
        footer.append(keep, confirm);

        panel.append(header, body, footer);
        dialog.append(panel);
        // However the modal closes (Keep, Esc, the dark layer), a delete already sent still reports its answer
        dialog.addEventListener("close", async () => {
            dialog.remove();
            resolve(pending ? await pending : { cancelled: true });
        }, { once: true });
        document.body.append(dialog);
        openModal(dialog, { opener });
    });
}

// user is the signed-in user (null on public pages, where there are no drafts).
export function initDraftPrompt(user) {
    let opening = false;

    if (user) {
        if (window.location.pathname !== NCR_CREATE_PATH) {
            // Move the old local draft to the server on the first app page,
            // then tell the navigation how many drafts there are.
            getMyDrafts().then(result => {
                if (!result.ok) console.warn(result.message);
            });
        } else {
            // The create page still owns its in-progress local form, so leave
            // that to its autosave and only read the count.
            listNcrs({ draft: "mine" }).then(response => {
                if (response.ok && Array.isArray(response.data)) announceDraftCount(response.data.length);
            });
        }
    }

    document.addEventListener("click", async event => {
        const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
        if (!link || event.defaultPrevented || event.button !== 0) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

        const url = new URL(link.href, window.location.href);
        if (url.pathname !== NCR_CREATE_PATH || window.location.pathname === NCR_CREATE_PATH) return;

        event.preventDefault();
        if (opening) return;
        opening = true;

        const startNew = () => { window.location.href = NCR_CREATE_PATH; };
        const show = async () => {
            const result = await getMyDrafts();
            if (!result.ok) {
                openDraftError(result.message, {
                    opener: link,
                    // A draft the server rejected is discarded when starting a new NCR, so the user is never stuck
                    allowStartNew: true,
                    onStartNew: () => {
                        if (result.rejected) clearDraft(null);
                        startNew();
                    },
                    onRetry: async () => {
                        // Retry the list request; a failed migration is retried too.
                        migrationPromise = null;
                        closeModal();
                        opening = false;
                        await show();
                    }
                });
                return;
            }

            if (!result.drafts.length) {
                startNew();
                return;
            }
            openDraftPrompt(result.drafts, { opener: link, onStartNew: startNew });
        };

        try {
            await show();
        } finally {
            opening = false;
        }
    });
}
