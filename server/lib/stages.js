// Which stage each section belongs to, and where an NCR goes after a section is submitted.
// See "What moves where" under POST /api/ncrs/:id/sections/:section/submit in docs/api-contract.md

export const SECTION_STAGE = {
  quality: "Quality",
  engineering: "Engineering",
  operations: "Operations",
  procurement: "Procurement",
  closure: "Quality Close-out",
};

// TODO B11: add operations, procurement and closure once those sections can be submitted
export function nextStage(section, ncr) {
  if (section === "quality") return Number(ncr.ncrEngineeringRequired) ? "Engineering" : "Operations";
  if (section === "engineering") return "Operations";
  return null;
}
