// "Continue your draft or start a new NCR?" dialog (opens from any New NCR link).
//
// A half-written new NCR waits in localStorage (draft-autosave.js). When one
// exists, a click on a link to the create page asks first instead of going
// straight there. Continue opens the form with the draft filled in; Start new
// throws the draft away.
//
//   initDraftPrompt();                                  // once, from app.js
//   openDraftPrompt(draft, { opener, onContinue, onStartNew });   // also for demos
import { openModal } from "./modal.js";
import { readDraft, clearDraft } from "./draft-autosave.js";
import { formatDateTime } from "../utils/formatters.js";
import { iconHtml } from "../utils/icons.js";
import { NCR_CREATE_PATH, DRAFT_RESTORE_URL } from "../utils/paths.js";

function buildDialog(draft) {
    const dialog = document.createElement("dialog");
    dialog.className = "modal";
    dialog.setAttribute("aria-labelledby", "draft-prompt-title");
    dialog.setAttribute("aria-modal", "true");
    dialog.innerHTML = `
        <div class="modal__panel">
            <header class="modal__head">
                <h2 class="modal__title" id="draft-prompt-title">You have a draft NCR</h2>
                <button type="button" class="icon-btn" data-modal-close aria-label="Close dialog">${iconHtml("close")}</button>
            </header>
            <div class="modal__body">
                <p>You started a new NCR and did not finish it. It was last saved ${formatDateTime(draft.savedAt)}.</p>
                <p>Continue where you left off, or start a new NCR? Starting a new one deletes the draft.</p>
            </div>
            <footer class="modal__foot">
                <button type="button" class="btn btn--secondary" data-modal-close>Cancel</button>
                <button type="button" class="btn btn--secondary" data-draft-new>Start new</button>
                <button type="button" class="btn btn--primary" data-draft-continue autofocus>Continue draft</button>
            </footer>
        </div>`;
    return dialog;
}

export function openDraftPrompt(draft, { opener, onContinue, onStartNew }) {
    const dialog = buildDialog(draft);
    document.body.append(dialog);
    dialog.addEventListener("close", () => dialog.remove());
    dialog.querySelector("[data-draft-continue]").addEventListener("click", onContinue);
    dialog.querySelector("[data-draft-new]").addEventListener("click", onStartNew);
    openModal(dialog, { opener });
}

export function initDraftPrompt() {
    document.addEventListener("click", event => {
        const link = event.target.closest("a[href]");
        if (!link || event.defaultPrevented || event.button !== 0) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

        const url = new URL(link.href, window.location.href);
        if (url.pathname !== NCR_CREATE_PATH || window.location.pathname === NCR_CREATE_PATH) return;

        const draft = readDraft(null);
        if (!draft) return;

        event.preventDefault();
        openDraftPrompt(draft, {
            opener: link,
            onContinue: () => { window.location.href = DRAFT_RESTORE_URL; },
            onStartNew: () => {
                clearDraft(null);
                window.location.href = NCR_CREATE_PATH;
            }
        });
    });
}
