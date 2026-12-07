// The order an NCR moves through, and where it goes next.
// Spelling must match the hstFromStage / hstToStage CHECK in server/db/schema.sql.
// Kept pure (no database, no Fastify) so it can be checked by hand.
// See "What moves where" under POST /api/ncrs/:id/sections/:section/submit in docs/api-contract.md

// Purchasing (section 3 of the paper form) keeps the stage name "Operations" because the history rows
// and the database CHECKs use it. Quality Close-out (P3-12, #535) is the last stage: Quality re-inspects,
// signs off and closes the NCR. Screens show STAGE_LABEL instead of these names.
export const STAGES = ["Quality", "Engineering", "Operations", "Quality Close-out"];
export const STATUSES = ["Active", "Closed"];
export const PROCESS_TYPES = ["Supplier or Rec-Insp", "WIP (Production Order)"];
export const DISPOSITIONS = ["Use As Is", "Repair", "Rework", "Scrap"];
export const PURCHASING_DECISIONS = [
  "Return to Supplier (rework / replacement)",
  "Rework In-House",
  "Scrap in House",
  "Defer for HBC Engineering Review",
];

// The name people see for each stage. Use this for every stage name in a message.
export const STAGE_LABEL = {
  Quality: "Quality",
  Engineering: "Engineering",
  Operations: "Purchasing",
  "Quality Close-out": "Close-out",
};

// The groups that work on each stage (Administrators can work on every stage). A notice for a
// stage goes to each of these groups.
export const STAGE_GROUPS = {
  Quality: ["Quality"],
  Engineering: ["Engineering"],
  Operations: ["Operations", "Procurement"],
  "Quality Close-out": ["Quality"],
};

// Which stage each section belongs to
export const SECTION_STAGE = {
  quality: "Quality",
  engineering: "Engineering",
  purchasing: "Operations",
  closeout: "Quality Close-out",
};

// Returns the stage after `current`, skipping Engineering when Quality unticked
// ncrEngineeringRequired (the database gives 1 / 0, the request body gives true / false).
// Returns null after the last stage (Close-out closes the NCR), or for a stage name that is not in STAGES.
export function nextStage(current, ncr) {
  const i = STAGES.indexOf(current);
  if (i === -1) return null;
  let next = STAGES[i + 1];
  if (next === "Engineering" && !ncr.ncrEngineeringRequired) {
    next = STAGES[i + 2];
  }
  return next ?? null;
}

// The one label every page shows for an NCR's Status. It is worked out, never stored:
// "Draft" is not a third status (the client rule is Active / Closed only).
// What each Active stage is called. Close-out is Quality's second turn, so it says so.
export const STAGE_DISPLAY_STATUS = {
  ...Object.fromEntries(STAGES.map((stage) => [stage, `With ${STAGE_LABEL[stage]}`])),
  "Quality Close-out": "With Quality (close-out)",
};

export const DISPLAY_STATUSES = ["Draft", ...Object.values(STAGE_DISPLAY_STATUS), "Closed", "Cancelled"];

// ncr needs ncrIsDraft (1 / 0), ncrStatus, ncrStage and ncrCancelReason. Cancelled (a Closed NCR an
// Administrator cancelled) wins, then Closed, then Draft, then the stage.
export function displayStatus(ncr) {
  if (ncr.ncrStatus === "Closed" && ncr.ncrCancelReason != null) return "Cancelled";
  if (ncr.ncrStatus === "Closed") return "Closed";
  if (ncr.ncrIsDraft) return "Draft";
  return STAGE_DISPLAY_STATUS[ncr.ncrStage] ?? STAGE_DISPLAY_STATUS.Quality;
}
