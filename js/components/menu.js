/* Dropdown menu (molecule). Markup and styles: css/molecules/menu.css
   The WAI-ARIA menu button pattern:
   - Click, Enter, Space or Down opens the menu on the first item; Up opens it on the last
   - Up / Down / Home / End move between items, Esc closes and returns to the button
   - Tab, a click outside or choosing an item closes it

   initMenu(root) wires one [data-menu]. It returns { close, refresh }: call
   refresh() after hiding or showing items, so a menu with nothing in it hides its button. */

const ITEM = '[role="menuitem"]';

export function initMenu(root) {
    const trigger = root.querySelector("[data-menu-trigger]");
    // The popup: role="menu" itself, or a box holding a .menu__header and a role="menu" list
    const list = root.querySelector(".menu__list");
    const items = () => [...list.querySelectorAll(ITEM)].filter((item) => !item.hidden && !item.disabled);

    function open(focusLast = false) {
        list.hidden = false;
        trigger.setAttribute("aria-expanded", "true");
        const visible = items();
        visible[focusLast ? visible.length - 1 : 0]?.focus();
    }

    function close({ focusTrigger = false } = {}) {
        if (list.hidden) return;
        list.hidden = true;
        trigger.setAttribute("aria-expanded", "false");
        if (focusTrigger) trigger.focus();
    }

    trigger.addEventListener("click", () => (list.hidden ? open() : close()));

    trigger.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        open(event.key === "ArrowUp");
    });

    list.addEventListener("keydown", (event) => {
        const visible = items();
        const index = visible.indexOf(document.activeElement);
        let next = null;

        if (event.key === "ArrowDown") next = visible[(index + 1) % visible.length];
        else if (event.key === "ArrowUp") next = visible[(index - 1 + visible.length) % visible.length];
        else if (event.key === "Home") next = visible[0];
        else if (event.key === "End") next = visible[visible.length - 1];
        else if (event.key === "Escape") close({ focusTrigger: true });
        else if (event.key === "Tab") close();
        else return;

        if (event.key !== "Tab") event.preventDefault();
        next?.focus();
    });

    // Choosing an item closes the menu; the item's own click handler does the work
    list.addEventListener("click", (event) => {
        if (event.target.closest(ITEM)) close();
    });

    document.addEventListener("click", (event) => {
        if (!root.contains(event.target)) close();
    });

    return {
        close,
        refresh() {
            trigger.hidden = items().length === 0;
            // A separator only shows with a visible item on both sides of it
            for (const sep of list.querySelectorAll(".menu__sep")) {
                const before = [...list.querySelectorAll(ITEM)].filter((item) => sep.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_PRECEDING);
                const after = [...list.querySelectorAll(ITEM)].filter((item) => sep.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING);
                sep.hidden = !before.some((item) => !item.hidden) || !after.some((item) => !item.hidden);
            }
        }
    };
}
