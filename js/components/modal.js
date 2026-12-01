/* Modal / bottom sheet (C-045). Markup and styles: css/organisms/modal.css.

   openModal(dialog, { opener });
   closeModal();

   dialog is a <dialog class="modal">. showModal() makes everything behind it
   inert; trapFocus() (focus-trap.js) keeps Tab inside, closes on Esc and puts
   focus back on the opener. A click on the dark layer behind the panel closes
   it, and so does any [data-modal-close] button inside. The page behind does
   not scroll while it is open. Only one modal is open at a time.

   Pass the button that opened it as opener: Safari does not focus a button
   when it is clicked, so document.activeElement cannot be trusted. Focus
   starts on the first [autofocus] element, or the first focusable one.
   The dialog fires "close" when it is closed, however that happened.

   buildModal(title, titleId) makes the dialog in script: { dialog, panel, body }.
   The caller fills the body, appends a .modal__foot to the panel if it needs
   one, adds the dialog to the page and opens it. */
import { trapFocus } from "./focus-trap.js";
import { el, button } from "../utils/dom.js";
import { icon } from "../utils/icons.js";

let active = null;

function cleanup() {
    if (!active) return;
    const { dialog, release, controller } = active;
    active = null;
    controller.abort();
    release();
    document.body.classList.remove("has-modal");
    if (dialog.open) dialog.close();
}

export function closeModal() {
    cleanup();
}

export function openModal(dialog, { opener = document.activeElement } = {}) {
    if (active || dialog.open) return;

    const controller = new AbortController();
    const { signal } = controller;

    document.body.classList.add("has-modal");
    dialog.showModal();

    // Only the dark layer is the dialog itself: the panel fills it. Both the
    // press and the release must land there, so dragging a text selection out
    // of a field does not close it.
    let pressedOnScrim = false;
    dialog.addEventListener("pointerdown", event => { pressedOnScrim = event.target === dialog; }, { signal });
    dialog.addEventListener("click", event => {
        if (pressedOnScrim && event.target === dialog) cleanup();
        else if (event.target.closest("[data-modal-close]")) cleanup();
    }, { signal });

    // Esc is handled by the focus trap; this catches the browser's own
    // cancel (for example the Android back gesture) and a close from a
    // <form method="dialog"> button.
    dialog.addEventListener("cancel", event => { event.preventDefault(); cleanup(); }, { signal });
    dialog.addEventListener("close", cleanup, { signal });

    const release = trapFocus(dialog, {
        onEscape: cleanup,
        initialFocus: dialog.querySelector("[autofocus]") ?? undefined,
        returnFocusTo: opener
    });

    active = { dialog, release, controller };
}

// A <dialog class="modal"> with a title and a close button. It is removed from
// the page when it closes, however it closes (close button, Esc, the dark layer).
export function buildModal(titleText, titleId) {
    const dialog = el("dialog", "modal");
    dialog.setAttribute("aria-labelledby", titleId);

    const title = el("h2", "modal__title", titleText);
    title.id = titleId;
    const close = button("", "icon-btn");
    close.setAttribute("data-modal-close", "");
    close.setAttribute("aria-label", "Close dialog");
    close.append(icon("close"));

    const header = el("header", "modal__head");
    header.append(title, close);
    const body = el("div", "modal__body");
    const panel = el("div", "modal__panel");
    panel.append(header, body);
    dialog.append(panel);

    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    return { dialog, panel, body };
}

// <button data-modal-open="dialog-id"> opens that dialog. Call once per page.
export function initModals(root = document) {
    root.querySelectorAll("[data-modal-open]").forEach(button => {
        button.addEventListener("click", () => {
            const dialog = document.getElementById(button.dataset.modalOpen);
            if (dialog) openModal(dialog, { opener: button });
        });
    });
}
