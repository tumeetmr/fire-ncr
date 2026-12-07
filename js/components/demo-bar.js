/* Demo bar (molecule, css/molecules/demo-bar.css): a floating "Demo" button in the bottom-right corner
   that opens a panel of demo actions, like a payment test-card helper. Only built in demo mode (GET /api/config)
   (js/components/demo-tools.js), so it is never in the page's HTML.

   addDemoGroup({ title, order, buttons: [{ label, name, onClick }] }) adds one row of buttons to the panel:
     label   the text on the button ("Good data")
     name    the button's accessible name when the label alone is not clear ("Fill Quality with good data")
     onClick runs on click; while it runs (it may return a promise) the button is disabled
   Groups are shown by order (lowest first). The panel's open state is kept for the tab,
   so it stays open from one page to the next during a demo. Escape closes it. */
import { el, button } from "../utils/dom.js";
import { icon } from "../utils/icons.js";

const OPEN_KEY = "fireNcr.demoBarOpen";
const PANEL_ID = "demo-bar-panel";

let bar = null;

function readOpen() {
    try {
        return sessionStorage.getItem(OPEN_KEY) === "true";
    } catch {
        return false;
    }
}

function saveOpen(open) {
    try {
        sessionStorage.setItem(OPEN_KEY, String(open));
    } catch {
        // storage blocked: the panel still opens and closes on this page
    }
}

// One row of demo buttons (also used on its own in ui-kit.html)
export function buildDemoRow(buttons) {
    const row = el("div", "demo-bar__row");
    for (const { label, name, onClick } of buttons) {
        const node = button(label, "btn btn--secondary btn--sm", async () => {
            node.disabled = true;
            try {
                await onClick();
            } finally {
                node.disabled = false;
            }
        });
        if (name) node.setAttribute("aria-label", name);
        row.append(node);
    }
    return row;
}

function buildBar() {
    const root = el("aside", "demo-bar");
    root.setAttribute("aria-label", "Demo tools");

    const panel = el("div", "demo-bar__panel");
    panel.id = PANEL_ID;
    const header = el("div", "demo-bar__header");
    header.append(el("p", "demo-bar__title", "Demo tools"), el("p", "demo-bar__note", "Test site only. Not part of the product"));
    const groups = el("div", "demo-bar__groups");
    panel.append(header, groups);

    const toggle = button("", "demo-bar__toggle");
    toggle.setAttribute("aria-controls", PANEL_ID);
    toggle.append(icon("shield", "icon--md"), el("span", "demo-bar__toggle-text", "Demo"));

    const setOpen = (open) => {
        panel.hidden = !open;
        toggle.setAttribute("aria-expanded", String(open));
        saveOpen(open);
    };
    toggle.addEventListener("click", () => setOpen(panel.hidden));
    root.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || panel.hidden) return;
        setOpen(false);
        toggle.focus();
    });

    root.append(panel, toggle);
    document.body.append(root);
    setOpen(readOpen());
    return { groups };
}

export function addDemoGroup({ title, order = 0, buttons }) {
    bar ??= buildBar();
    const group = el("section", "demo-bar__group");
    group.dataset.order = String(order);
    const heading = el("h2", "demo-bar__group-title", title);
    heading.id = `demo-bar-group-${bar.groups.children.length + 1}`;
    group.setAttribute("aria-labelledby", heading.id);
    group.append(heading, buildDemoRow(buttons));

    const after = [...bar.groups.children].find((other) => Number(other.dataset.order) > order);
    bar.groups.insertBefore(group, after ?? null);
    return group;
}
