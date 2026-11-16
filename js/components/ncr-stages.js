/* The NCR workflow stages and where one NCR is in them. Used by the stepper
   and the workflow routing rail card on the details, create and edit pages. */

// The stages in workflow order, spelled exactly as the API sends ncrStage
export const STAGES = ["Quality", "Engineering", "Operations", "Procurement", "Quality Close-out"];

// The words shown under each step, so the state is not only shown by colour
const STATE_TEXT = {
    done: "Done",
    current: "Current",
    upcoming: "Locked",
    skipped: "Not required",
    stopped: "Closed here",
    unreached: "Not reached"
};

// The stepper modifier for each state
const STEP_CLASS = {
    done: "stepper__step--done",
    current: "stepper__step--active",
    upcoming: "stepper__step--locked",
    skipped: "stepper__step--skipped",
    stopped: "stepper__step--skipped",
    unreached: "stepper__step--locked"
};

// The stage number atom modifier for each state ({n} is the step number)
const STAGE_NUM_CLASS = {
    done: "stage-num--done",
    current: "stage-num--n{n}",
    upcoming: "stage-num--locked",
    skipped: "stage-num--skipped",
    stopped: "stage-num--skipped",
    unreached: "stage-num--locked"
};

// A closed NCR that never reached Quality Close-out (closed as wrong data, or replaced)
export function isClosedEarly(ncr) {
    return ncr.ncrStatus === "Closed" && ncr.ncrStage !== "Quality Close-out";
}

// Work out whether one step is done, current, upcoming or skipped
export function stageState(ncr, index) {
    // Engineering is skipped when Quality said it is not needed (0 from the database)
    if (STAGES[index] === "Engineering" && Number(ncr.ncrEngineeringRequired) === 0) {
        return "skipped";
    }

    if (ncr.ncrStatus === "Closed") {
        // Closed part-way (wrong data, replaced): the steps after the stage it stopped at were never reached
        if (isClosedEarly(ncr)) {
            const stoppedAt = STAGES.indexOf(ncr.ncrStage);
            if (index < stoppedAt) return "done";
            return index === stoppedAt ? "stopped" : "unreached";
        }
        // Closed after Quality close-out: every step is finished
        return "done";
    }

    // Compare this step's position with the NCR's current stage
    const currentIndex = STAGES.indexOf(ncr.ncrStage);
    if (currentIndex === -1 || index > currentIndex) return "upcoming";
    return index < currentIndex ? "done" : "current";
}

// The stage number atom for one state: green tick when done, grey lock when
// upcoming, dashed when skipped, otherwise the stage colour with its number.
// The name and state are written beside it, so screen readers skip the circle.
function buildMarker(state, index) {
    const marker = document.createElement("span");
    marker.className = "stage-num " + STAGE_NUM_CLASS[state].replace("{n}", index + 1);
    marker.setAttribute("aria-hidden", "true");
    if (state === "done" || state === "upcoming" || state === "unreached") {
        marker.innerHTML = `<svg class="icon" focusable="false"><use href="/assets/icons/sprite.svg#icon-${state === "done" ? "check" : "lock"}"></use></svg>`;
    } else {
        marker.textContent = state === "skipped" || state === "stopped" ? "–" : String(index + 1);
    }
    return marker;
}

// Build the five-step stepper inside the container
export function renderStepper(container, ncr) {
    const list = document.createElement("ol");
    list.className = "stepper";
    list.setAttribute("aria-label", "NCR progress");

    STAGES.forEach((stage, index) => {
        const state = stageState(ncr, index);
        const item = document.createElement("li");

        item.className = `stepper__step ${STEP_CLASS[state]}`;
        if (state === "current") item.setAttribute("aria-current", "step");

        const name = document.createElement("span");
        name.className = "stepper__name";
        name.textContent = stage;

        const stateLabel = document.createElement("span");
        stateLabel.className = "stepper__state";
        stateLabel.textContent = STATE_TEXT[state];

        item.append(buildMarker(state, index), name, stateLabel);
        list.appendChild(item);
    });
    container.replaceChildren(list);
}

// Build the workflow routing rail card's list: the same stages and states,
// as a short vertical list
export function renderRouting(list, ncr) {
    list.replaceChildren(...STAGES.map((stage, index) => {
        const state = stageState(ncr, index);
        const item = document.createElement("li");
        item.className = `rail-routing__step rail-routing__step--${state}`;
        if (state === "current") item.setAttribute("aria-current", "step");

        const name = document.createElement("span");
        name.className = "rail-routing__name";
        name.textContent = stage;

        const stateLabel = document.createElement("span");
        stateLabel.className = "rail-routing__state";
        stateLabel.textContent = STATE_TEXT[state];

        item.append(buildMarker(state, index), name, stateLabel);
        return item;
    }));
}
