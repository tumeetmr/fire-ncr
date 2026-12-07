// The NCR workflow, as the browser sees it. The server's copy is
// server/lib/workflow.js: keep the two lists in step.
import { daysBetween } from "./formatters.js";

// The stages in order, spelled exactly as the API sends ncrStage. Purchasing (section 3 of the paper
// form) has the stage name "Operations", and Quality Close-out (Quality re-inspects and closes) is the
// last stage, so always show STAGE_LABEL on screen.
export const STAGES = ["Quality", "Engineering", "Operations", "Quality Close-out"];

// The name people see for each stage
export const STAGE_LABEL = {
    Quality: "Quality",
    Engineering: "Engineering",
    Operations: "Purchasing",
    "Quality Close-out": "Close-out"
};

// What the Status shows while an Active NCR waits at each stage ("With Purchasing").
// Close-out is Quality's second turn, so it says so.
export const STAGE_DISPLAY_STATUS = {
    ...Object.fromEntries(STAGES.map((stage) => [stage, `With ${STAGE_LABEL[stage]}`])),
    "Quality Close-out": "With Quality (close-out)"
};

// The groups that work on each stage (the server's STAGE_GROUPS)
const STAGE_GROUPS = {
    Quality: ["Quality"],
    Engineering: ["Engineering"],
    Operations: ["Operations", "Procurement"],
    "Quality Close-out": ["Quality"]
};

// The stages this user works on: their groups' stages, or every stage for an Administrator
export function stagesForUser(user) {
    const groups = user?.groups ?? [];
    if (groups.includes("Administrator")) return [...STAGES];
    return STAGES.filter((stage) => STAGE_GROUPS[stage].some((group) => groups.includes(group)));
}

// The values of displayStatus the server sends, in the order the Status column sorts
export const DISPLAY_STATUSES = ["Draft", ...Object.values(STAGE_DISPLAY_STATUS), "Closed", "Cancelled"];

export const PURCHASING_DECISIONS = [
    "Return to Supplier (rework / replacement)",
    "Rework In-House",
    "Scrap in House",
    "Defer for HBC Engineering Review"
];

export const PROCESS_TYPES = {
    supplier: "Supplier or Rec-Insp",
    wip: "WIP (Production Order)"
};

export const isWip = (ncr) => ncr.ncrProcessType === PROCESS_TYPES.wip;

// Whole days from when the NCR was raised until it was closed, or until today while it is open
export function daysOpen(ncr) {
    const closedAt = ncr.ncrStatus === "Closed"
        ? (ncr.history ?? []).find((event) => event.hstToStatus === "Closed")?.hstTimestamp
        : null;
    return daysBetween(ncr.ncrCreatedAt ?? ncr.ncrQualityDate, closedAt);
}

// Where Quality sends an NCR when it is submitted
export const stageAfterQuality = (engineeringRequired) => (engineeringRequired ? "Engineering" : "Operations");
