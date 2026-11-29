// Draft row (molecule). Markup and styles: css/molecules/draft-row.css
//
//   const row = buildDraftRow(draft, { onContinue, onDelete });
//
// The NCR number, what it is about and when it was last saved, with Continue and
// a trash button. Delete asks "Are you sure?" inside the row, so the dialog around
// it stays the only modal. onDelete(draft) resolves to { ok, message }.
import { formatDateTime, ncrLabel } from "../utils/formatters.js";
import { el, button } from "../utils/dom.js";
import { icon } from "../utils/icons.js";

function describe(draft) {
    const supplier = draft.supplier?.supName;
    const product = draft.product?.prodDescription;
    if (supplier && product) return `${supplier} · ${product}`;
    return supplier || product || draft.ncrDefectDescription || "Details not entered yet";
}

export function buildDraftRow(draft, { onContinue, onDelete }) {
    const label = ncrLabel(draft);
    const row = el("article", "draft-row");

    const details = el("div", "draft-row__details");
    details.append(
        el("h3", "draft-row__number", label),
        el("p", "draft-row__description", describe(draft)),
        el("p", "draft-row__saved", `Saved ${formatDateTime(draft.ncrUpdatedAt ?? draft.ncrCreatedAt)}`)
    );

    const actions = el("div", "draft-row__actions");
    const message = el("div", "draft-row__message");

    const continueButton = button("Continue", "btn btn--secondary btn--sm", () => onContinue(draft));
    continueButton.setAttribute("aria-label", `Continue draft ${label}`);
    const deleteButton = button("", "icon-btn icon-btn--danger", askToDelete);
    deleteButton.setAttribute("aria-label", `Delete draft ${label}`);
    deleteButton.append(icon("trash"));
    actions.append(continueButton, deleteButton);

    function showActions() {
        row.classList.remove("is-confirming");
        actions.replaceChildren(continueButton, deleteButton);
    }

    function showError(text) {
        const notice = el("p", "draft-row__error", text);
        notice.setAttribute("role", "alert");
        message.replaceChildren(notice);
    }

    function askToDelete() {
        message.replaceChildren();
        row.classList.add("is-confirming");

        const question = el("p", "draft-row__confirm", `Delete ${label}? This cannot be undone.`);
        question.setAttribute("role", "alert");

        const cancel = button("Cancel", "btn btn--secondary btn--sm", () => {
            showActions();
            deleteButton.focus();
        });
        const confirm = button("Delete", "btn btn--danger btn--sm", async () => {
            cancel.disabled = true;
            confirm.disabled = true;
            const result = await onDelete(draft);
            // On success the list removes this row, so only a failure lands here
            if (result?.ok) return;
            cancel.disabled = false;
            confirm.disabled = false;
            showError(`The draft could not be deleted. ${result?.message ?? "Please try again."}`);
            confirm.focus();
        });

        actions.replaceChildren(question, cancel, confirm);
        cancel.focus();
    }

    row.append(details, actions, message);
    return row;
}
