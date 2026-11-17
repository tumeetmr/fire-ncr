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
   The state lives in the DOM, so it is kept for this page visit only. */
export function setStageCardOpen(card, open) {
    const toggle = card.querySelector(".stage-card__toggle");
    if (!toggle) return;
    toggle.setAttribute("aria-expanded", String(open));
    const text = toggle.querySelector("[data-toggle-text]");
    if (text) text.textContent = open ? "Collapse" : "Expand";
    for (const id of toggle.getAttribute("aria-controls").split(" ")) {
        const part = document.getElementById(id);
        if (part) part.hidden = !open;
    }
    card.dispatchEvent(new CustomEvent("stagecardtoggle"));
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
