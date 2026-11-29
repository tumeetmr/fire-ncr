/* The New NCR dialog. Choosing New NCR while you have drafts opens it: the main
   action, Start a new NCR, is at the top, and your drafts are listed under it
   to continue or delete. With no drafts, New NCR goes straight on: the edit page
   with ?new makes an empty draft and opens it (js/pages/ncr-form.js).
   The one old localStorage draft is moved to the server before the list loads. */
import { openModal, closeModal } from "./modal.js";
import { readDraft, clearDraft, DRAFTS_CHANGED } from "./draft-autosave.js";
import { buildDraftRow } from "./draft-row.js";
import { icon } from "../utils/icons.js";
import { el, button, errorText } from "../utils/dom.js";
import { ncrLabel } from "../utils/formatters.js";
import { ncrEditUrl, NEW_NCR_URL, isNewNcrUrl } from "../utils/paths.js";
import { createNcr, deleteNcr, listNcrs } from "../services/ncr-service.js";

let migrationPromise = null;

// Move the pre-B19, single local draft to the server once. Keep the local copy
// if the server rejects it or cannot be reached, so the user's work is safe.
async function moveLegacyDraft() {
    const legacy = readDraft(null);
    if (!legacy) return { ok: true };

    const response = await createNcr({ ...legacy.data, draft: true });
    if (!response.ok) {
        // The server said the values are not valid: retrying can never work, so
        // starting a new NCR discards it and the user is never stuck
        const rejected = response.errors && !response.errors.network;
        return {
            ok: false,
            rejected,
            message: `Your browser draft could not be moved to the server. ${errorText(response)}${rejected ? " Starting a new NCR will discard it." : ""}`
        };
    }

    clearDraft(null);
    return { ok: true };
}

// The lock makes two open tabs take turns, so the server never gets the draft twice
function migrateLegacyDraft() {
    if (navigator.locks?.request) return navigator.locks.request("fire-ncr-draft-migration", moveLegacyDraft);
    return moveLegacyDraft();
}

function announceDraftCount(count) {
    document.dispatchEvent(new CustomEvent(DRAFTS_CHANGED, { detail: { count } }));
}

async function getMyDrafts() {
    migrationPromise ??= migrateLegacyDraft();
    const migration = await migrationPromise;
    if (!migration.ok) {
        migrationPromise = null; // try the move again next time
        return migration;
    }

    const response = await listNcrs({ draft: "mine" });
    if (!response.ok) return { ok: false, message: `Your drafts could not be loaded. ${errorText(response)}` };
    const drafts = Array.isArray(response.data) ? response.data : [];
    announceDraftCount(drafts.length);
    return { ok: true, drafts };
}

// A <dialog class="modal"> with a title and a close button; the caller fills the body
function buildModal(titleText, titleId) {
    const dialog = el("dialog", "modal");
    dialog.setAttribute("aria-labelledby", titleId);

    const title = el("h2", "modal__title", titleText);
    title.id = titleId;
    const close = button("", "icon-btn");
    close.setAttribute("data-modal-close", "");
    close.setAttribute("aria-label", "Close dialog");
    close.append(icon("close"));

    const header = el("header", "modal__head");
    header.append(title, close);
    const body = el("div", "modal__body");
    const panel = el("div", "modal__panel");
    panel.append(header, body);
    dialog.append(panel);

    // Removed when it closes, however it closes (close button, Esc, the dark layer)
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    return { dialog, body };
}

function startNewButton(onStartNew) {
    const start = button("Start a new NCR", "btn btn--primary btn--block", onStartNew);
    start.prepend(icon("plus"));
    start.setAttribute("autofocus", ""); // the main action takes focus when the dialog opens
    return start;
}

/* The dialog with your drafts. onContinue(draft) and onDelete(id) default to
   opening the edit page and the server delete; the UI kit passes fake ones. */
export function openDraftPrompt(drafts, { opener, onStartNew, onContinue, onDelete }) {
    const { dialog, body } = buildModal("New NCR", "draft-prompt-title");
    const start = startNewButton(onStartNew);

    const heading = el("h3", "draft-list__heading");
    const list = el("div", "draft-list");
    const setHeading = () => { heading.textContent = `Or continue a draft (${drafts.length})`; };

    function render() {
        setHeading();
        list.replaceChildren(...drafts.map((draft) => buildDraftRow(draft, {
            onContinue: onContinue ?? ((item) => { window.location.href = ncrEditUrl(item.Id); }),
            onDelete: async (item) => {
                const response = await (onDelete ?? deleteNcr)(item.Id);
                if (!response.ok) return { ok: false, message: errorText(response) };

                const index = drafts.findIndex((d) => d.Id === item.Id);
                drafts.splice(index, 1);
                // A demo (fake onDelete) must not change the real navigation
                if (!onDelete) announceDraftCount(drafts.length);

                if (!drafts.length) {
                    heading.remove();
                    list.remove();
                    start.focus();
                    return { ok: true };
                }
                render();
                list.children[Math.min(index, drafts.length - 1)].querySelector("button")?.focus();
                return { ok: true };
            }
        })));
    }

    body.append(start);
    if (drafts.length) {
        render();
        body.append(heading, list);
    }
    document.body.append(dialog);
    openModal(dialog, { opener });
    return dialog;
}

// The drafts could not be loaded: say why, and offer Try again and Start a new NCR
function openDraftError(message, { opener, onStartNew, onRetry }) {
    const { dialog, body } = buildModal("New NCR", "draft-prompt-title");
    const notice = el("p", "draft-list__error", message);
    notice.setAttribute("role", "alert");
    const actions = el("div", "draft-list__error-actions");
    actions.append(button("Try again", "btn btn--secondary", onRetry), startNewButton(onStartNew));
    body.append(notice, actions);
    document.body.append(dialog);
    openModal(dialog, { opener });
    return dialog;
}

/* "Delete draft NCR 2026-012?" in the shared modal, then the server delete.
   Resolves to { cancelled: true }, { ok: true } or { ok: false, message }. A
   failure closes the modal first, so the caller's toast is not hidden behind it. */
export function confirmDeleteDraft(ncr, { opener, onDelete = deleteNcr } = {}) {
    return new Promise((resolve) => {
        let pending = null;

        const dialog = el("dialog", "modal");
        dialog.setAttribute("aria-labelledby", "delete-draft-title");
        dialog.setAttribute("aria-describedby", "delete-draft-text");

        const title = el("h2", "modal__title", `Delete draft ${ncrLabel(ncr)}?`);
        title.id = "delete-draft-title";
        const header = el("header", "modal__head");
        header.append(title);

        const text = el("p", "", "This cannot be undone. Attachments are removed too.");
        text.id = "delete-draft-text";
        const body = el("div", "modal__body");
        body.append(text);

        // Keep draft is the safe default: focus starts there
        const keep = button("Keep draft", "btn btn--secondary");
        keep.setAttribute("data-modal-close", "");
        keep.setAttribute("autofocus", "");
        const confirm = button("Delete draft", "btn btn--danger", async () => {
            keep.disabled = true;
            confirm.disabled = true;
            pending = onDelete(ncr.Id).then((response) => (response.ok ? { ok: true } : { ok: false, message: errorText(response) }));
            await pending;
            closeModal();
        });

        const footer = el("footer", "modal__foot");
        footer.append(keep, confirm);
        const panel = el("div", "modal__panel");
        panel.append(header, body, footer);
        dialog.append(panel);

        // However the modal closes, a delete already sent still reports its answer
        dialog.addEventListener("close", async () => {
            dialog.remove();
            resolve(pending ? await pending : { cancelled: true });
        }, { once: true });
        document.body.append(dialog);
        openModal(dialog, { opener });
    });
}

// user is the signed-in user (null on public pages, where there are no drafts)
export function initDraftPrompt(user) {
    // Move the old local draft to the server on the first app page, and count the drafts
    if (user) {
        getMyDrafts().then((result) => {
            if (!result.ok) console.warn(result.message);
        });
    }

    let opening = false;
    document.addEventListener("click", async (event) => {
        const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
        if (!link || event.defaultPrevented || event.button !== 0) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!isNewNcrUrl(new URL(link.href, window.location.href))) return;

        event.preventDefault();
        if (opening) return;
        opening = true;

        const startNew = () => { window.location.href = NEW_NCR_URL; };
        const show = async () => {
            const result = await getMyDrafts();
            if (!result.ok) {
                openDraftError(result.message, {
                    opener: link,
                    onStartNew: () => {
                        if (result.rejected) clearDraft(null);
                        startNew();
                    },
                    onRetry: async () => {
                        migrationPromise = null;
                        closeModal();
                        await show();
                    }
                });
                return;
            }
            if (!result.drafts.length) startNew();
            else openDraftPrompt(result.drafts, { opener: link, onStartNew: startNew });
        };

        try {
            await show();
        } finally {
            opening = false;
        }
    });
}
