/* Focus trap for drawers and modals (shared with C-060).

   const release = trapFocus(panel, { onEscape: close, returnFocusTo: opener });
   ...
   release();

   While the trap is on, Tab and Shift+Tab cycle inside the container, focus
   that escapes is pulled back in, and Esc calls onEscape. Focus starts on
   initialFocus (or the first focusable element). release() turns the trap off
   and puts focus back on returnFocusTo, or on whatever had focus before.
   Pass the opener as returnFocusTo: Safari does not focus a button when it is
   clicked, so document.activeElement cannot be trusted. */

const FOCUSABLE = [
    "a[href]",
    "button:not([disabled])",
    "input:not([disabled]):not([type='hidden'])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[tabindex]:not([tabindex='-1'])"
].join(",");

function focusableIn(container) {
    return [...container.querySelectorAll(FOCUSABLE)].filter(el => el.getClientRects().length > 0);
}

export function trapFocus(container, { onEscape, initialFocus, returnFocusTo } = {}) {
    const previous = returnFocusTo ?? document.activeElement;

    const onKeydown = event => {
        if (event.key === "Escape") {
            event.preventDefault();
            onEscape?.();
            return;
        }
        if (event.key !== "Tab") return;

        const items = focusableIn(container);
        if (items.length === 0) {
            event.preventDefault();
            return;
        }
        const first = items[0];
        const last = items[items.length - 1];

        if (!container.contains(document.activeElement)) {
            event.preventDefault();
            first.focus();
        } else if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    };

    // A click or script that moves focus outside is pulled back in
    const onFocusin = event => {
        if (!container.contains(event.target)) {
            (focusableIn(container)[0] ?? container).focus();
        }
    };

    document.addEventListener("keydown", onKeydown);
    document.addEventListener("focusin", onFocusin);
    (initialFocus ?? focusableIn(container)[0] ?? container).focus();

    return function release() {
        document.removeEventListener("keydown", onKeydown);
        document.removeEventListener("focusin", onFocusin);
        previous?.focus?.();
    };
}
