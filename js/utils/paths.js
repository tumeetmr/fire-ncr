// Page addresses and the query value the create page reads, kept in one place.
export const NCR_CREATE_PATH = "/pages/ncr-create.html";

// "Continue draft" opens the create page with this, so the draft is filled in
// without asking again.
export const DRAFT_RESTORE_URL = `${NCR_CREATE_PATH}?draft=restore`;
export const isDraftRestore = (search) => new URLSearchParams(search).get("draft") === "restore";
