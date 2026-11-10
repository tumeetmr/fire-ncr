// Writes one ncr_history row every time an NCR changes hands.
// Only call this from server routes — never from a page script.
// action is always one of the ACTIONS values below (see docs/data-model.md)

import { insertHistory } from "../db/history-repo.js";

export const ACTIONS = {
  created: "Created",
  draftSaved: "Draft saved",
  updated: "Updated",
  sectionCompleted: "Section completed",
  sentBack: "Sent back",
  closed: "Closed",
  attachmentAdded: "Attachment added",
  attachmentRemoved: "Attachment removed",
};

// run is optional: pass the function from transaction() to save the row inside it
export function appendHistory({ ncrId, userId, action, fromStage, toStage, fromStatus, toStatus }, run) {
  return insertHistory({
    hstNCRId: ncrId,
    hstUserId: userId,
    hstAction: action,
    hstFromStage: fromStage,
    hstToStage: toStage,
    hstFromStatus: fromStatus,
    hstToStatus: toStatus,
    hstTimestamp: new Date().toISOString(),
  }, run);
}
