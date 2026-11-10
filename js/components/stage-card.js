/* Stage form card behaviour (see css/organisms/stage-form-card.css for the
   markup). setStageCardState() changes the status chip and marks the card so
   its look follows the state: current (editable), done (read-only) or locked. */

const STATES = {
    current: { label: "Current", chip: "chip--blue" },
    done: { label: "Done", chip: "chip--green" },
    locked: { label: "Locked", chip: "chip--grey" },
    skipped: { label: "Skipped", chip: "chip--grey" }
};

export function setStageCardState(card, state) {
    const config = STATES[state];
    if (!config) throw new Error(`Unknown stage card state: ${state}`);

    const chip = card.querySelector("[data-stage-status]");
    chip.className = `chip ${config.chip}`;
    chip.textContent = config.label;
    card.dataset.state = state;
}
