// Icons from the shared sprite (assets/icons/sprite.svg). Every icon inherits
// the text colour and is hidden from screen readers: the text beside it, or the
// button's aria-label, says what it means.
const SPRITE = "/assets/icons/sprite.svg";
const SVG_NS = "http://www.w3.org/2000/svg";

// As a string, for markup built with a template literal
export function iconHtml(name, classes = "icon--md") {
    return `<svg class="icon ${classes}" aria-hidden="true" focusable="false"><use href="${SPRITE}#icon-${name}"></use></svg>`;
}

// As an element, for markup built with document.createElement
export function icon(name, classes = "icon--md") {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", `icon ${classes}`.trim());
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const use = document.createElementNS(SVG_NS, "use");
    use.setAttribute("href", `${SPRITE}#icon-${name}`);
    svg.append(use);
    return svg;
}
