// Server-backed list shown when someone chooses New NCR while they have drafts.
// The one legacy localStorage draft is migrated to the server before the list loads.
import { openModal } from "./modal.js";
import { readDraft, clearDraft } from "./draft-autosave.js";
import { formatDateTime } from "../utils/formatters.js";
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
async function migrateLegacyDraft() {
    const legacy = readDraft(null);
    if (!legacy) return { ok: true, migrated: false };

    const response = await createNcr({ ...legacy.data, draft: true });
    if (!response.ok) {
        return { ok: false, message: `Your saved browser draft could not be moved to the server. ${errorText(response)}` };
    }

    clearDraft(null);
    return { ok: true, migrated: true };
}

async function getMyDrafts() {
    migrationPromise ??= migrateLegacyDraft();
    const migration = await migrationPromise;
    if (!migration.ok) return migration;

    const response = await listNcrs({ draft: "mine" });
    if (!response.ok) return { ok: false, message: `Your drafts could not be loaded. ${errorText(response)}` };
    return { ok: true, drafts: Array.isArray(response.data) ? response.data : [] };
}

function makeButton(label, className, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = label;
    button.addEventListener("click", onClick);
    return button;
}

function draftDescription(draft) {
    const supplier = draft.supplier?.supName;
    const product = draft.product?.prodDescription;
    if (supplier && product) return `${supplier} · ${product}`;
    return supplier || product || draft.ncrDefectDescription || "Details not entered yet";
}

function renderDraftRows(list, drafts, onEmpty, onContinue) {
    list.replaceChildren();
    if (!drafts.length) {
        const empty = document.createElement("p");
        empty.className = "draft-list__empty";
        empty.textContent = "You do not have any saved drafts.";
        list.append(empty);
        onEmpty?.();
        return;
    }

    for (const draft of drafts) {
        const row = document.createElement("article");
        row.className = "draft-list__item";

        const details = document.createElement("div");
        details.className = "draft-list__details";

        const number = document.createElement("h3");
        number.className = "draft-list__number";
        number.textContent = `NCR ${draft.ncrNumber ?? draft.Id}`;

        const description = document.createElement("p");
        description.className = "draft-list__description";
        description.textContent = draftDescription(draft);

        const saved = document.createElement("p");
        saved.className = "draft-list__saved";
        saved.textContent = `Last saved ${formatDateTime(draft.ncrUpdatedAt ?? draft.ncrCreatedAt)}`;
        details.append(number, description, saved);

        const actions = document.createElement("div");
        actions.className = "draft-list__actions";
        actions.append(
            makeButton("Continue", "btn btn--primary", () => {
                if (onContinue) onContinue(draft);
                else window.location.href = `${EDIT_PATH}?id=${encodeURIComponent(draft.Id)}`;
            }),
            makeButton("Delete", "btn btn--danger", async (event) => {
                // The button is disabled while the server confirms the deletion.
                const button = event.currentTarget;
                if (!window.confirm(`Delete draft NCR ${draft.ncrNumber ?? draft.Id}? This cannot be undone.`)) return;
                button.disabled = true;
                const response = await deleteNcr(draft.Id);
                if (!response.ok) {
                    button.disabled = false;
                    window.alert(`The draft could not be deleted. ${errorText(response)}`);
                    return;
                }
                drafts = drafts.filter(item => item.Id !== draft.Id);
                renderDraftRows(list, drafts, onEmpty, onContinue);
            })
        );

        row.append(details, actions);
        list.append(row);
    }
}

function buildDialog({ drafts = [], message = "", opener, onStartNew, onContinue, onRetry, allowStartNew = true }) {
    const dialog = document.createElement("dialog");
    dialog.className = "modal";
    dialog.setAttribute("aria-labelledby", "draft-prompt-title");
    dialog.setAttribute("aria-modal", "true");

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
    intro.textContent = message || (drafts.length
        ? "Choose a draft to continue, or start a new NCR."
        : "You have no saved drafts. You can start a new NCR.");
    body.append(intro);

    const list = document.createElement("div");
    list.className = "draft-list";
    if (!message) renderDraftRows(list, drafts, null, onContinue);
    body.append(list);

    const footer = document.createElement("footer");
    footer.className = "modal__foot";
    footer.append(makeButton("Cancel", "btn btn--secondary", () => dialog.close()));
    if (message && onRetry) footer.append(makeButton("Try again", "btn btn--secondary", onRetry));
    if (allowStartNew) footer.append(makeButton("Start new NCR", "btn btn--primary", onStartNew));

    panel.append(header, body, footer);
    dialog.append(panel);
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    document.body.append(dialog);
    openModal(dialog, { opener });
    return dialog;
}

export function openDraftPrompt(drafts, { opener, onStartNew, onContinue }) {
    return buildDialog({ drafts, opener, onStartNew, onContinue });
}

function openDraftError(message, { opener, onStartNew, onRetry, allowStartNew }) {
    return buildDialog({ message, opener, onStartNew, onRetry, allowStartNew });
}

export function initDraftPrompt() {
    let opening = false;

    // Start migration on the first authenticated app page. The create page
    // still owns its in-progress local form, so leave that page to its autosave.
    if (window.location.pathname !== NCR_CREATE_PATH) {
        migrationPromise ??= migrateLegacyDraft();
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
                    onStartNew: startNew,
                    allowStartNew: !result.message.startsWith("Your saved browser draft could not be moved"),
                    onRetry: async () => {
                        // Retry the list request; a failed migration is retried too.
                        migrationPromise = null;
                        const dialog = document.querySelector("dialog.modal");
                        dialog?.close();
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
