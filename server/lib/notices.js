// The in-app notices (the bell) a submit makes, and saving them. One place for the wording, so the
// routes and the sample data (server/db/seed.js) always write the same messages.
// See docs/api-contract.md -> When notices are made.

import { STAGE_GROUPS, STAGE_LABEL } from "./workflow.js";
import { insertNotificationForGroups } from "../db/notification-repo.js";

// What a re-inspection failure writes on the closed NCR's history ("Closed: " + this, at most MAX_CLOSE_REASON)
export const REINSPECTION_FAILED = "Re-inspection failed";

// The notice a submit makes, or null for none.
// Quality goes to Engineering, or to Purchasing when Engineering is not required;
// Engineering goes to Purchasing and names the disposition; Purchasing goes to Quality for close-out.
// It goes to every group of the next stage. Close-out closes the NCR, so its notice is made by the
// submit itself (closedNotice).
export function noticeFor(section, ncr, merged, toStage) {
  if (!toStage || section === "closeout") return null;
  const detail = section === "engineering" ? ` (Engineering: ${merged.engDisposition})` : "";
  return {
    groups: STAGE_GROUPS[toStage], type: "Section ready",
    message: `NCR ${ncr.ncrNumber} is ready for ${STAGE_LABEL[toStage]}${detail}`,
  };
}

// The notice to Quality when close-out closes the NCR: closed, or closed and replaced by a new NCR Quality must finish
export function closedNotice(ncr, replacementNumber) {
  return {
    groups: STAGE_GROUPS.Quality, type: "Closed",
    message: replacementNumber
      ? `NCR ${ncr.ncrNumber} failed re-inspection. Start NCR ${replacementNumber}`
      : `NCR ${ncr.ncrNumber} was closed at ${STAGE_LABEL["Quality Close-out"]}`,
  };
}

// Saves a notice for each of its groups. run comes from transaction().
// at is optional: routes leave it out (now); the seed passes a date in the past.
export function saveNotice(notice, ncrId, userId, run, at) {
  return insertNotificationForGroups(notice.groups, {
    notNCRId: Number(ncrId), notType: notice.type, notMessage: notice.message, notCreatedByUserId: userId, notCreatedAt: at,
  }, run);
}
