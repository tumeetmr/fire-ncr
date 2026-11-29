/* Builds form fields from a plain description, using the field, label, input
   and choice components (css/molecules/field.css, css/atoms/label.css,
   css/atoms/input.css, css/molecules/choice-group.css).

   A field description:
   { name, label, type: "text" | "number" | "date" | "textarea" | "choice" | "select",
     required, readonly, placeholder, help, rows, options: [{ value, label }], value }

   Every field is in exactly one state, shown by a text marker beside the label
   (so the state never depends on colour): required, optional or readonly. */
import { el } from "../utils/dom.js";
import { icon } from "../utils/icons.js";
import { buildSearchablePicker } from "./searchable-picker.js";

const MARKER_TEXT = { required: "Required", optional: "Optional", readonly: "Read-only" };

export function fieldState(required, readonly = false) {
    if (readonly) return "readonly";
    return required ? "required" : "optional";
}

function stateClass(required, readonly) {
    return `is-${fieldState(required, readonly)}`;
}

// The hint under a field. The form's Help switch hides every [data-help-text].
export function helpText(id, text) {
    const hint = el("p", "hint", text);
    hint.id = id;
    hint.dataset.helpText = "";
    return hint;
}

function buildStar() {
    const star = el("span", "label__star", "*");
    star.setAttribute("aria-hidden", "true");
    return star;
}

function applyMarker(marker, state) {
    marker.className = `field-marker field-marker--${state}`;
    marker.textContent = MARKER_TEXT[state];
    // A required input already announces "required", so that marker is for eyes only
    if (state === "required") marker.setAttribute("aria-hidden", "true");
    else marker.removeAttribute("aria-hidden");
}

function buildMarker(state) {
    const marker = el("span");
    applyMarker(marker, state);
    return marker;
}

// <label class="label"> with the star (eyes only) and the text marker
export function buildLabel(text, forId, required, readonly = false) {
    const label = el("label", "label");
    label.htmlFor = forId;
    label.append(text);
    if (required && !readonly) label.append(buildStar());
    label.append(buildMarker(fieldState(required, readonly)));
    return label;
}

// Keeps the wrapper class, the star and the text marker in step when a field changes state
export function setLabelState(wrap, state) {
    wrap.classList.remove("is-required", "is-optional", "is-readonly");
    wrap.classList.add(`is-${state}`);

    const label = wrap.querySelector(".label");
    if (!label) return;
    const star = label.querySelector(".label__star");
    if (state === "required" && !star) label.insertBefore(buildStar(), label.querySelector(".field-marker"));
    if (state !== "required" && star) star.remove();

    const marker = label.querySelector(".field-marker");
    if (marker) applyMarker(marker, state);
    else label.append(buildMarker(state));
}

function describeWith(input, wrap, help) {
    if (!help) return;
    const helpId = `${input.id}-help`;
    input.setAttribute("aria-describedby", helpId);
    wrap.append(helpText(helpId, help));
}

// A text, number, date or textarea field
function buildInputField({ name, label, type = "text", required = false, readonly = false, placeholder = "", help = "", rows = 4 }) {
    const wrap = el("div", `field ${stateClass(required, readonly)}`);

    let input;
    if (type === "textarea") {
        input = el("textarea", "textarea");
        input.rows = rows;
    } else {
        input = el("input", "input");
        input.type = type;
        if (type === "number") {
            input.min = "1";
            input.step = "1";
            input.inputMode = "numeric";
        }
    }
    input.id = `f-${name}`;
    input.name = name;
    input.placeholder = placeholder;
    input.required = required && !readonly;
    input.readOnly = readonly;

    // A date shows the calendar icon in the input's trailing slot
    let control = input;
    if (type === "date") {
        control = el("div", "input-group");
        control.append(input, icon("calendar", "icon--md input-group__icon"));
    }

    wrap.append(buildLabel(label, input.id, required, readonly), control);
    describeWith(input, wrap, help);
    return wrap;
}

// A radio group drawn as choice cards (Yes / No, or a list of options)
function buildChoiceField({ name, label, required = false, options, value = "", help = "" }) {
    const wrap = el("div", `choice-group ${stateClass(required, false)}`);
    wrap.dataset.name = name;
    wrap.dataset.choiceGroup = "";
    wrap.setAttribute("role", "radiogroup");

    const title = el("span", "label");
    title.id = `f-${name}-label`;
    title.append(label);
    if (required) {
        title.append(buildStar());
        wrap.setAttribute("aria-required", "true");
    }
    title.append(buildMarker(fieldState(required)));
    wrap.setAttribute("aria-labelledby", title.id);

    const row = el("div", "choice-group__options");
    for (const option of options) {
        const radio = el("input", "choice__input");
        radio.type = "radio";
        radio.name = name;
        radio.value = option.value;
        radio.checked = option.value === value;
        const card = el("label", "choice choice--card");
        card.append(radio, option.label);
        row.append(card);
    }

    wrap.append(title, row);
    if (help) {
        const helpId = `f-${name}-help`;
        wrap.setAttribute("aria-describedby", helpId);
        wrap.append(helpText(helpId, help));
    }
    return wrap;
}

export function buildField(field) {
    if (field.type === "choice") return buildChoiceField(field);
    if (field.type === "select") return buildSearchablePicker(field, buildLabel);
    return buildInputField(field);
}

// The box around one field: a choice group, a picker or a plain field
export function fieldWrapper(form, name) {
    return form.querySelector(`[data-name="${name}"], [data-picker-name="${name}"]`)
        ?? form.querySelector(`#f-${name}`)?.closest(".field");
}

// What a link to a field moves focus to: the first choice, or the box the user types in
export function focusTargetFor(wrap) {
    return wrap?.querySelector('input:not([type="hidden"]):not(:disabled), textarea') ?? null;
}

export function setFieldVisible(form, name, visible) {
    const wrap = fieldWrapper(form, name);
    if (wrap) wrap.hidden = !visible;
}

export function setFieldRequired(form, name, required) {
    const wrap = fieldWrapper(form, name);
    const input = form.querySelector(`[name="${name}"]`);
    if (!wrap || !input) return;
    input.required = required;
    setLabelState(wrap, fieldState(required));
}

/* A finished stage is read-only, not disabled: its values stay focusable and
   readable by a screen reader. Radios have no readonly, so a marked group's
   clicks are cancelled by the form (see [data-readonly]). */
export function setReadOnly(root) {
    root.querySelectorAll('input:not([type="radio"]):not([type="hidden"]), textarea').forEach((input) => {
        input.readOnly = true;
        input.setAttribute("aria-readonly", "true");
    });
    root.querySelectorAll(".choice-group").forEach((group) => {
        group.dataset.readonly = "";
        group.setAttribute("aria-readonly", "true");
    });
    root.querySelectorAll(".field, .choice-group").forEach((wrap) => {
        wrap.removeAttribute("aria-required");
        setLabelState(wrap, "readonly");
    });
}
