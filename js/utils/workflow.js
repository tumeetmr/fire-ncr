// The NCR workflow, as the browser sees it. The server's copy is
// server/lib/workflow.js: keep the two lists in step.
import { daysBetween } from "./formatters.js";

// The stages in order, spelled exactly as the API sends ncrStage
export const STAGES = ["Quality", "Engineering", "Operations", "Procurement", "Quality Close-out"];

// The group that works on each stage (Quality also closes the NCR out)
const STAGE_GROUP = {
    "Quality": "Quality",
    "Engineering": "Engineering",
    "Operations": "Operations",
    "Procurement": "Procurement",
    "Quality Close-out": "Quality"
};

// The stages this user works on: their groups' stages, or every stage for an Administrator
export function stagesForUser(user) {
    const groups = user?.groups ?? [];
    if (groups.includes("Administrator")) return [...STAGES];
    return STAGES.filter((stage) => groups.includes(STAGE_GROUP[stage]));
}

// The values of displayStatus the server sends, in the order the Status column sorts
export const DISPLAY_STATUSES = [
    "Draft",
    "With Quality",
    "With Engineering",
    "With Operations",
    "With Purchasing",
    "Awaiting Quality close-out",
    "Closed",
    "Cancelled"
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
