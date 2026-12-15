// The in-app notices (the bell) a submit makes, and saving them. One place for the wording, so the
// routes and the sample data (server/db/seed.js) always write the same messages. The emails
// (server/lib/email.js) are built from these same notices.
// See docs/api-contract.md -> When notices are made.
//
// A notice is { groups, type, tag, message, title, detail, linkNcrId }:
//   tag        the coloured label in the email header: the next stage, "Closed" or "Re-inspection failed"
//   message    what the bell shows and the database keeps, e.g. "NCR 2026-012 is ready for Purchasing (Engineering: Rework)"
//   title      the message without the detail; the email subject, e.g. "NCR 2026-012 is ready for Purchasing"
//   detail     the extra line, or null, e.g. "Engineering: Rework"
//   linkNcrId  the NCR the email opens when it is not the notice's own NCR (the replacement NCR), or null

import { STAGE_GROUPS, STAGE_LABEL } from "./workflow.js";
import { notifyGroup } from "./notify.js";

// What a re-inspection failure writes on the closed NCR's history ("Closed: " + this, at most MAX_CLOSE_REASON)
export const REINSPECTION_FAILED = "Re-inspection failed";

function notice({ groups, type, tag, title, detail = null, linkNcrId = null }) {
  return { groups, type, tag, title, detail, linkNcrId, message: detail ? `${title} (${detail})` : title };
}

// The notice a submit makes, or null for none.
// Quality goes to Engineering, or to Purchasing when Engineering is not required;
// Engineering goes to Purchasing and names the disposition; Purchasing goes to Quality for close-out.
// It goes to every group of the next stage. Close-out closes the NCR, so its notice is made by the
// submit itself (closedNotice).
export function noticeFor(section, ncr, merged, toStage) {
  if (!toStage || section === "closeout") return null;
  return notice({
    groups: STAGE_GROUPS[toStage], type: "Section ready", tag: STAGE_LABEL[toStage],
    title: `NCR ${ncr.ncrNumber} is ready for ${STAGE_LABEL[toStage]}`,
    detail: section === "engineering" ? `Engineering: ${merged.engDisposition}` : null,
  });
}

// The notice to Quality when close-out closes the NCR: closed, or closed and replaced by a new NCR Quality must finish.
// replacementId (optional) makes the email open the new NCR instead of the closed one.
export function closedNotice(ncr, replacementNumber, replacementId = null) {
  return notice({
    groups: STAGE_GROUPS.Quality, type: "Closed",
    tag: replacementNumber ? REINSPECTION_FAILED : "Closed",
    title: replacementNumber
      ? `NCR ${ncr.ncrNumber} failed re-inspection. Start NCR ${replacementNumber}`
      : `NCR ${ncr.ncrNumber} was closed at ${STAGE_LABEL["Quality Close-out"]}`,
    linkNcrId: replacementNumber ? replacementId : null,
  });
}

// Saves a notice for each of its groups and returns them, ready for sendNoticeEmails (server/lib/notify.js)
// once the transaction has committed. ncr is { Id, ncrNumber }; run comes from transaction().
// at is optional: routes leave it out (now); the seed passes a date in the past (and sends no email).
export async function saveNotice(notice, ncr, userId, run, at) {
  const saved = [];
  for (const group of notice.groups) {
    saved.push(await notifyGroup({ ncr, group, type: notice.type, message: notice.message, userId, at, notice }, run));
  }
  return saved;
}
