// Small helpers for building markup with createElement. Text always goes in
// through textContent, so names and descriptions typed by users are never read as HTML.

// el("p", "hint", "Saved") -> <p class="hint">Saved</p>
export function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
}

// A type="button" button that runs onClick
export function button(label, className, onClick) {
    const node = el("button", className, label);
    node.type = "button";
    if (onClick) node.addEventListener("click", onClick);
    return node;
}

// The first message in a { ok: false, errors } answer, or the fallback
export function errorText(response, fallback = "Please try again.") {
    return Object.values(response?.errors ?? {}).join(" ") || fallback;
}

// Moves focus to an element and glides it into view. focus() alone jumps there at once,
// so it is told not to scroll; scrollIntoView() then follows the page's scroll-behavior
// (smooth, or instant for people who ask for reduced motion, css/base.css).
// block: "start" for a heading or a box, "center" for a field so its label shows above it.
export function focusAndScroll(target, block = "start") {
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block });
}

// A table cell; the label names it when rows stack on narrow screens
export function cell(label, content) {
    const td = document.createElement("td");
    if (label) td.dataset.label = label;
    td.append(content);
    return td;
}
