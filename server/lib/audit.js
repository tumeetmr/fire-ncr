// Writes one ncr_history row every time an NCR changes hands.
// Only call this from server routes — never from a page script.
// action is always one of the ACTIONS values below (see docs/data-model.md)

import { insertHistory } from "../db/history-repo.js";

export const ACTIONS = {
  created: "Created",
  draftSaved: "Draft saved",
  // An Engineering draft save on a submitted NCR. It is what puts the NCR in the engineer's My drafts.
  engineeringDraftSaved: "Engineering draft saved",
  // The same for a Purchasing draft save: it puts the NCR in the Purchasing agent's My drafts.
  purchasingDraftSaved: "Purchasing draft saved",
  // The same for a Close-out draft save: it puts the NCR in the Quality inspector's My drafts.
  closeoutDraftSaved: "Close-out draft saved",
  updated: "Updated",
  sectionCompleted: "Section completed",
  sentBack: "Sent back",
  closed: "Closed",
  cancelled: "Cancelled",
  attachmentAdded: "Attachment added",
  attachmentRemoved: "Attachment removed",
};

// hstAction is VARCHAR(50). The history text for a cancel is "Cancelled: " plus the reason, cut to fit
// with "…" when it is longer (the whole reason is kept on the NCR in ncrCancelReason)
const MAX_ACTION = 50;
export function cancelledAction(reason) {
  const text = `${ACTIONS.cancelled}: ${reason}`;
  return text.length <= MAX_ACTION ? text : `${text.slice(0, MAX_ACTION - 1).trimEnd()}…`;
}

// run is optional: pass the function from transaction() to save the row inside it.
// at is optional too: routes leave it out (now); the seed passes a date in the past.
export function appendHistory({ ncrId, userId, action, fromStage, toStage, fromStatus, toStatus, at }, run) {
  return insertHistory({
    hstNCRId: ncrId,
    hstUserId: userId,
    hstAction: action,
    hstFromStage: fromStage,
    hstToStage: toStage,
    hstFromStatus: fromStatus,
    hstToStatus: toStatus,
    hstTimestamp: at ?? new Date().toISOString(),
  }, run);
}
