/* Form errors: a message under each field with a problem, and one summary box
   at the top that lists them all (css/molecules/notice.css, css/molecules/field.css).

   showErrors(form, { fieldName: "message", _form: "message" });  // field names come from the server or validation.js
   clearErrors(form);

   Each field problem in the summary is a link that moves focus to its field.
   Anything that is not a field (_form, network, server) is plain text. The
   summary has role="alert" and takes focus, so it is read out and is the next Tab stop. */
import { el, focusAndScroll } from "../utils/dom.js";
import { icon } from "../utils/icons.js";
import { fieldWrapper, focusTargetFor } from "./form-fields.js";
import { setStageCardOpen } from "./stage-card.js";

const SUMMARY_ID = "form-error";

// Where the summary goes: the top of the first card's body, or before the form
function summaryBox(form) {
    let box = document.getElementById(SUMMARY_ID);
    if (box) return box;

    box = el("div");
    box.id = SUMMARY_ID;
    box.tabIndex = -1;
    const body = form.querySelector(".stage-card__body");
    if (body) body.prepend(box);
    else form.before(box);
    return box;
}

function showSummary(form, fieldProblems, general) {
    const box = summaryBox(form);
    const count = fieldProblems.length;

    const list = el("ul", "notice__list");
    for (const { message, target } of fieldProblems) {
        const link = el("a", "", message);
        link.href = `#${target.id}`;
        link.addEventListener("click", (event) => {
            event.preventDefault();
            focusAndScroll(target, "center");
        });
        const item = el("li");
        item.append(link);
        list.append(item);
    }
    // for (const message of general) list.append(el("li", "", message));

    // const body = el("div", "notice__body");
    // body.append(el("p", "notice__title", count ? `Fix ${count} ${count === 1 ? "field" : "fields"} to continue` : "Error"), list);

    const notice = el("div", "notice notice--error");
    notice.setAttribute("role", "alert");
    notice.append(icon("alert", "icon--md notice__icon"), body);

    box.replaceChildren(notice);
    box.hidden = false;
    const card = box.closest(".stage-card");
    if (card) setStageCardOpen(card, true);
    focusAndScroll(box);
}

// One message for the whole form (the NCR did not load, the lists did not load)
export function showFormError(form, message) {
    showSummary(form, [], [message]);
}

export function clearErrors(form) {
    const box = document.getElementById(SUMMARY_ID);
    if (box) box.hidden = true;

    form.querySelectorAll(".has-error").forEach((wrap) => wrap.classList.remove("has-error"));
    form.querySelectorAll("[data-field-error]").forEach((note) => note.remove());
    form.querySelectorAll("[aria-invalid]").forEach((input) => {
        input.removeAttribute("aria-invalid");
        const ids = (input.getAttribute("aria-describedby") ?? "").split(" ").filter((id) => id && !id.endsWith("-error"));
        if (ids.length) input.setAttribute("aria-describedby", ids.join(" "));
        else input.removeAttribute("aria-describedby");
    });
}

export function showErrors(form, errors) {
    clearErrors(form);
    const general = [];
    const fieldProblems = [];

    for (const [name, message] of Object.entries(errors)) {
        const wrap = fieldWrapper(form, name);
        if (!wrap) {
            general.push(message);
            continue;
        }

        // No role="alert" on the note: the summary is the one announcement
        const note = el("p", "field-error");
        note.id = `f-${name}-error`;
        note.dataset.fieldError = "";
        note.append(icon("alert", "icon--sm"), message);
        wrap.classList.add("has-error");
        wrap.append(note);

        // The group for a choice, the box the user types in otherwise
        const isChoice = wrap.classList.contains("choice-group");
        const described = isChoice ? wrap : wrap.querySelector('input:not([type="hidden"]), textarea');
        described.setAttribute("aria-invalid", "true");
        const ids = described.getAttribute("aria-describedby");
        described.setAttribute("aria-describedby", ids ? `${ids} ${note.id}` : note.id);

        const focusTarget = focusTargetFor(wrap);
        if (focusTarget) fieldProblems.push({ message, target: focusTarget });
        else general.push(message);
    }

    // List problems in screen order, whatever order they were sent in
    fieldProblems.sort((a, b) => (a.target.compareDocumentPosition(b.target) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

    // A collapsed card hides its errors: open it first
    const cards = form.matches(".stage-card") ? [form] : form.querySelectorAll(".stage-card");
    cards.forEach((card) => {
        if (card.querySelector(".has-error")) setStageCardOpen(card, true);
    });

    if (fieldProblems.length || general.length) showSummary(form, fieldProblems, general);
}
