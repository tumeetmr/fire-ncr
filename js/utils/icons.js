// Icon markup from the shared sprite, for HTML built as a string. The icon
// inherits the text colour and is hidden from screen readers.
export function iconHtml(name, size = "icon--md") {
    return `<svg class="icon ${size}" aria-hidden="true" focusable="false"><use href="/assets/icons/sprite.svg#icon-${name}"></use></svg>`;
}
