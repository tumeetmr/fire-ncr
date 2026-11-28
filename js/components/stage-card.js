/* Stage form card behaviour (see css/organisms/stage-form-card.css for the
   markup). setStageCardState() changes the status chip and marks the card so
   its look follows the state: current (editable), done (read-only) or locked. */

const STATES = {
    current: { label: "Current", chip: "chip--blue" },
    done: { label: "Done", chip: "chip--green" },
    locked: { label: "Locked", chip: "chip--grey" },
    skipped: { label: "Skipped", chip: "chip--grey" }
};

/* Collapse. The header's .stage-card__toggle button sets aria-expanded and
   hides the elements named in its aria-controls (the body and the footer).
   The state lives in the DOM, so it is kept for this page visit only.
   The button says Collapse / Expand unless it has data-open-text and
   data-closed-text (a finished Quality says Hide Quality / Show Quality).
   A filled [data-collapsed-summary] in the card shows only while it is closed. */
export function setStageCardOpen(card, open) {
    const toggle = card.querySelector(".stage-card__toggle");
    if (!toggle) return;
    toggle.setAttribute("aria-expanded", String(open));
    const text = toggle.querySelector("[data-toggle-text]");
    if (text) {
        text.textContent = open
            ? toggle.dataset.openText ?? "Collapse"
            : toggle.dataset.closedText ?? "Expand";
    }
    for (const id of toggle.getAttribute("aria-controls").split(" ")) {
        const part = document.getElementById(id);
        if (part) part.hidden = !open;
    }
    const summary = card.querySelector("[data-collapsed-summary]");
    if (summary) summary.hidden = open || !summary.textContent.trim();
    card.dispatchEvent(new CustomEvent("stagecardtoggle"));
}

/* A finished stage starts minimized to its summary bar: the summary items are
   joined with a separator, and the button gets its own Show / Hide words.
   The fields stay in the page (hidden, so out of the tab order). */
export function minimizeStageCard(card, { items, openText, closedText }) {
    const toggle = card.querySelector(".stage-card__toggle");
    const summary = card.querySelector("[data-collapsed-summary]");
    if (!toggle) return;
    if (openText) toggle.dataset.openText = openText;
    if (closedText) toggle.dataset.closedText = closedText;
    if (summary) {
        summary.replaceChildren();
        items.filter(Boolean).forEach((item, index) => {
            if (index) {
                const dot = document.createElement("span");
                dot.className = "stage-card__summary-sep";
                dot.setAttribute("aria-hidden", "true");
                dot.textContent = "·";
                summary.append(dot);
            }
            const part = document.createElement("span");
            part.textContent = item;
            summary.append(part);
        });
    }
    setStageCardOpen(card, false);
}

export function initStageCardToggle(card) {
    const toggle = card.querySelector(".stage-card__toggle");
    toggle?.addEventListener("click", () => {
        setStageCardOpen(card, toggle.getAttribute("aria-expanded") !== "true");
    });
}

/* Collapse all / Expand all. One button for every card: it collapses them all,
   unless they are all already collapsed, in which case it expands them all. */
export function initCollapseAll(button, cards) {
    if (!button || !cards?.length) return;
    const list = [...cards];
    const isOpen = (card) => card.querySelector(".stage-card__toggle")?.getAttribute("aria-expanded") === "true";
    const refresh = () => { button.textContent = list.some(isOpen) ? "Collapse all" : "Expand all"; };
    button.addEventListener("click", () => {
        const open = !list.some(isOpen);
        list.forEach((card) => setStageCardOpen(card, open));
    });
    list.forEach((card) => card.addEventListener("stagecardtoggle", refresh));
}

/* Jump to row: each link is a real <a href="#card-id">, so it still works
   without JavaScript. With it, the section is opened first and focus lands on
   its heading (tabindex="-1"). */
export function initJumpLinks(nav) {
    nav?.addEventListener("click", (event) => {
        const link = event.target.closest('a[href^="#"]');
        const card = link && document.querySelector(link.getAttribute("href"));
        if (!card) return;
        event.preventDefault();
        setStageCardOpen(card, true);
        card.querySelector(".stage-card__title")?.focus();
    });
}

export function setStageCardState(card, state) {
    const config = STATES[state];
    if (!config) throw new Error(`Unknown stage card state: ${state}`);

    const chip = card.querySelector("[data-stage-status]");
    chip.className = `chip ${config.chip}`;
    chip.textContent = config.label;
    card.dataset.state = state;
}
