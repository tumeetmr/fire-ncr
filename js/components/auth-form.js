// Error display shared by the sign-in, register, set-password and Users forms: a message next to each
// field, plus one box for problems that are not about a field. Both are announced
// to screen readers (role="alert"), and focus moves to the first field with a problem.
// A group of tick boxes with one name (like groups) gets its message under the .choice-group.
import { iconHtml } from "../utils/icons.js";

export function clearErrors(form) {
    form.querySelector("[data-form-error]")?.remove();
    form.querySelectorAll("[data-field-error]").forEach((el) => el.remove());
    form.querySelectorAll(".has-error").forEach((el) => el.classList.remove("has-error"));
    form.querySelectorAll("[aria-invalid]").forEach((el) => {
        el.removeAttribute("aria-invalid");
        const ids = (el.getAttribute("aria-describedby") ?? "").split(" ").filter((id) => id && !id.endsWith("-error"));
        if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
        else el.removeAttribute("aria-describedby");
    });
}

// errors is { fieldName: message }; a key with no matching input (like _form) goes in the box on top
export function showErrors(form, errors) {
    clearErrors(form);
    const general = [];
    let firstInvalid = null;

    for (const [name, message] of Object.entries(errors)) {
        const named = form.elements[name];
        // Several inputs with one name come back as a list: the first one carries the error
        const input = named instanceof RadioNodeList ? named[0] : named;
        if (!input) {
            general.push(message);
            continue;
        }
        const note = document.createElement("p");
        note.className = "field-error";
        note.id = `f-${name}-error`;
        note.dataset.fieldError = "";
        note.innerHTML = iconHtml("alert", "icon--sm");
        note.append(message);

        const wrap = input.closest(".field, .choice-group");
        wrap.classList.add("has-error");
        wrap.append(note);
        input.setAttribute("aria-invalid", "true");
        input.setAttribute("aria-describedby", [input.getAttribute("aria-describedby"), note.id].filter(Boolean).join(" "));
        firstInvalid ??= input;
    }

    if (general.length) {
        const box = document.createElement("div");
        box.className = "notice notice--error";
        box.dataset.formError = "";
        box.setAttribute("role", "alert");
        box.innerHTML = `${iconHtml("alert", "icon--md notice__icon")}<div class="notice__body"><p class="notice__text"></p></div>`;
        box.querySelector(".notice__text").textContent = general.join(" ");
        form.prepend(box);
    }

    // With a field problem focus goes to that field (its error is read with it); otherwise the alert is read
    firstInvalid?.focus();
}

// Disables the submit button while the request is out, so a double click cannot send twice
export function setBusy(button, busy) {
    button.disabled = busy;
    button.setAttribute("aria-busy", String(busy));
}
