// The order an NCR moves through, and where it goes next.
// Spelling must match the hstFromStage / hstToStage CHECK in server/db/schema.sql.
// Kept pure (no database, no Fastify) so it can be checked by hand.
// See "What moves where" under POST /api/ncrs/:id/sections/:section/submit in docs/api-contract.md

export const STAGES = ["Quality", "Engineering", "Operations", "Procurement", "Quality Close-out"];

// Which stage each section belongs to
export const SECTION_STAGE = {
  quality: "Quality",
  engineering: "Engineering",
  operations: "Operations",
  procurement: "Procurement",
  closure: "Quality Close-out",
};

// Returns the stage after `current`, skipping Engineering when Quality unticked
// ncrEngineeringRequired (the database gives 1 / 0, the request body gives true / false).
// Returns null after the last stage, or for a stage name that is not in STAGES.
export function nextStage(current, ncr) {
  const i = STAGES.indexOf(current);
  if (i === -1) return null;
  let next = STAGES[i + 1];
  if (next === "Engineering" && !ncr.ncrEngineeringRequired) {
    next = STAGES[i + 2];
  }
  return next ?? null;
}
