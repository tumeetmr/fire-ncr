// Draft row (molecule). Markup and styles: css/molecules/draft-row.css
//
//   const row = buildDraftRow(draft, { onContinue, onDelete });
//
// Shows the NCR number, what it is about and when it was last saved, with
// Continue and Delete buttons. Delete asks "Are you sure?" inside the row, so
// the dialog around it stays the only modal. onDelete(draft) resolves to
// { ok, message }; the row shows the message when the delete fails.
import { formatDateTime } from "../utils/formatters.js";

function makeButton(label, className, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = label;
    button.addEventListener("click", onClick);
    return button;
}

function describe(draft) {
    const supplier = draft.supplier?.supName;
    const product = draft.product?.prodDescription;
    if (supplier && product) return `${supplier} · ${product}`;
    return supplier || product || draft.ncrDefectDescription || "Details not entered yet";
}

function textElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
}

export function buildDraftRow(draft, { onContinue, onDelete }) {
    const label = `NCR ${draft.ncrNumber ?? draft.Id}`;

    const row = document.createElement("article");
    row.className = "draft-row";

    const details = document.createElement("div");
    details.className = "draft-row__details";
    details.append(
        textElement("h3", "draft-row__number", label),
        textElement("p", "draft-row__description", describe(draft)),
        textElement("p", "draft-row__saved", `Last saved ${formatDateTime(draft.ncrUpdatedAt ?? draft.ncrCreatedAt)}`)
    );

    const actions = document.createElement("div");
    actions.className = "draft-row__actions";
    const message = document.createElement("div");
    message.className = "draft-row__message";

    const continueButton = makeButton("Continue", "btn btn--primary btn--sm", () => onContinue(draft));
    const deleteButton = makeButton("Delete", "btn btn--danger btn--sm", () => askToDelete());
    deleteButton.setAttribute("aria-label", `Delete draft ${label}`);
    actions.append(continueButton, deleteButton);

    function showActions() {
        row.classList.remove("is-confirming");
        actions.replaceChildren(continueButton, deleteButton);
    }

    function showError(text) {
        const notice = document.createElement("div");
        notice.className = "notice notice--error";
        notice.setAttribute("role", "alert");
        const body = document.createElement("div");
        body.className = "notice__body";
        body.append(textElement("p", "notice__text", text));
        notice.append(body);
        message.replaceChildren(notice);
    }

    function askToDelete() {
        message.replaceChildren();
        row.classList.add("is-confirming");

        const question = textElement("p", "draft-row__confirm", `Delete draft ${label}? This cannot be undone.`);
        question.setAttribute("role", "alert");

        const cancel = makeButton("Cancel", "btn btn--secondary btn--sm", () => {
            showActions();
            deleteButton.focus();
        });
        const confirm = makeButton("Yes, delete", "btn btn--danger btn--sm", async () => {
            cancel.disabled = true;
            confirm.disabled = true;
            const result = await onDelete(draft);
            // On success the list removes this row, so only a failure lands here.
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
