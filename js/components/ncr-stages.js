/* Where one NCR is in the workflow, and the stepper that shows it
   (css/molecules/stepper.css) under the header card. */
import { STAGES, STAGE_LABEL } from "../utils/workflow.js";
import { icon } from "../utils/icons.js";
import { el } from "../utils/dom.js";

export { STAGES };

// The words for each state, so the state is never shown by colour alone
export const STATE_TEXT = {
    done: "Done",
    current: "Current",
    upcoming: "Locked",
    skipped: "Not required",
    stopped: "Closed here",
    unreached: "Not reached"
};

const STEP_CLASS = {
    done: "stepper__step--done",
    current: "stepper__step--active",
    upcoming: "stepper__step--locked",
    skipped: "stepper__step--skipped",
    stopped: "stepper__step--skipped",
    unreached: "stepper__step--locked"
};

// A closed NCR whose Close-out section was never completed (closed by hand, replaced or cancelled).
// The API sends ncrCloseoutComplete; completing Close-out is what closes an NCR normally
// (NCRs that Purchasing closed before P3-12 count as complete too).
export function isClosedEarly(ncr) {
    return ncr.ncrStatus === "Closed" && !ncr.ncrCloseoutComplete;
}

// done, current, upcoming, skipped, stopped or unreached, for the stage at this index
export function stageState(ncr, index) {
    // Engineering is skipped when Quality said it is not needed (0 from the database)
    if (STAGES[index] === "Engineering" && Number(ncr.ncrEngineeringRequired) === 0) return "skipped";

    if (ncr.ncrStatus === "Closed") {
        if (!isClosedEarly(ncr)) return "done";
        // Closed part-way: the steps after the stage it stopped at were never reached
        const stoppedAt = STAGES.indexOf(ncr.ncrStage);
        if (index < stoppedAt) return "done";
        return index === stoppedAt ? "stopped" : "unreached";
    }

    const currentIndex = STAGES.indexOf(ncr.ncrStage);
    if (currentIndex === -1 || index > currentIndex) return "upcoming";
    return index < currentIndex ? "done" : "current";
}

// The stage number atom: a tick when done, a lock when not reached, a dash when
// skipped, otherwise the number. The words beside it say the state, so it is aria-hidden.
function buildMarker(state, index) {
    const marker = el("span", "stage-num");
    marker.setAttribute("aria-hidden", "true");

    if (state === "done") {
        marker.classList.add("stage-num--done");
        marker.append(icon("check", ""));
    } else if (state === "upcoming" || state === "unreached") {
        marker.classList.add("stage-num--locked");
        marker.append(icon("lock", ""));
    } else if (state === "skipped" || state === "stopped") {
        marker.classList.add("stage-num--skipped");
        marker.textContent = "–";
    } else {
        marker.classList.add(`stage-num--n${index + 1}`);
        marker.textContent = String(index + 1);
    }
    return marker;
}

/* The stepper, one step per stage. links maps a stage index to the id of the card that
   shows it ({ 0: "stage-card" }): those steps become links that jump to the
   card (see initJumpLinks in js/components/stage-card.js). */
export function renderStepper(container, ncr, links = {}) {
    const list = el("ol", "stepper");
    list.setAttribute("aria-label", "NCR progress");

    STAGES.forEach((stage, index) => {
        const state = stageState(ncr, index);
        const item = el("li", `stepper__step ${STEP_CLASS[state]}`);
        if (state === "current") item.setAttribute("aria-current", "step");

        const target = links[index];
        const body = target ? el("a", "stepper__link") : item;
        if (target) {
            body.href = `#${target}`;
            item.classList.add("stepper__step--link");
            item.append(body);
        }
        body.append(buildMarker(state, index), el("span", "stepper__name", STAGE_LABEL[stage]), el("span", "stepper__state", STATE_TEXT[state]));
        list.append(item);
    });
    container.replaceChildren(list);
}
