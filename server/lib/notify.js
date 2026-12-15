// Telling a group about an NCR: the notice in the bell, then an email to everyone in the group (P3-7).
//
//   1. Inside the transaction: notifyGroup(...) for each group (saveNotice in server/lib/notices.js does it)
//   2. After the transaction has committed: sendNoticeEmails(notices)
//
// So an email is only sent for a save that really happened, and a failed email never undoes the save:
// the bell still works and the failure is in the log and in email_log.

import { query } from "../db/index.js";
import { insertNotification, getGroupId } from "../db/notification-repo.js";
import { listActiveUsersInGroup } from "../db/user-repo.js";
import { sendEmail, noticeEmail } from "./email.js";

// == Inserts the notice for one group (by grpName) and returns it, ready for sendNoticeEmails.
// == ncr is { Id, ncrNumber }; run comes from transaction(); at is optional (the seed's past dates).
// == notice (optional) is the whole notice from server/lib/notices.js, for the email's title, detail and tag.
export async function notifyGroup({ ncr, group, type, message, userId, at, notice = {} }, run = query) {
    const groupId = await getGroupId(group, run);
    const Id = await insertNotification({
        notNCRId: Number(ncr.Id), notGroupId: groupId, notType: type, notMessage: message,
        notCreatedByUserId: userId, notCreatedAt: at,
    }, run);
    return {
        Id, group, groupId, type, message, userId,
        title: notice.title ?? message,
        detail: notice.detail ?? null,
        tag: notice.tag ?? group,
        linkNcrId: notice.linkNcrId ?? null,
        ncr: { Id: Number(ncr.Id), ncrNumber: ncr.ncrNumber },
    };
}

// == What the email says about the NCR: supplier, item and quantities
async function ncrFacts(id) {
    const rows = await query(
        `SELECT ncr.Id, ncr.ncrNumber, ncr.ncrQuantityReceived, ncr.ncrQuantityDefective,
                supplier.supName, product.prodDescription
         FROM ncr
         LEFT JOIN supplier ON supplier.Id = ncr.ncrSupplierId
         LEFT JOIN product ON product.Id = ncr.ncrProductId
         WHERE ncr.Id = $1`,
        [id]
    );
    return rows[0] ?? null;
}

async function userName(id) {
    const rows = await query("SELECT usrFirstName, usrLastName FROM app_user WHERE Id = $1", [id]);
    return rows[0] ?? null;
}

// == Emails every active member of each notice's group. Call it after the transaction, with what
// == saveNotice returned. Someone in two of the groups (Operations and Procurement) gets one email.
// == Never throws; returns how many emails were sent and how many failed.
export async function sendNoticeEmails(notices) {
    const counts = { sent: 0, failed: 0 };
    if (!notices?.length) return counts;

    try {
        const ncrCache = new Map();
        const nameCache = new Map();
        const emailed = new Set();
        const jobs = [];

        for (const notice of notices) {
            if (!ncrCache.has(notice.ncr.Id)) ncrCache.set(notice.ncr.Id, await ncrFacts(notice.ncr.Id));
            if (!nameCache.has(notice.userId)) nameCache.set(notice.userId, await userName(notice.userId));
            const full = {
                ...notice,
                ncr: { ...notice.ncr, ...ncrCache.get(notice.ncr.Id) },
                sentBy: nameCache.get(notice.userId),
            };

            for (const user of await listActiveUsersInGroup(notice.groupId)) {
                if (emailed.has(user.Id) || !user.usrEmail) continue;
                emailed.add(user.Id);
                const email = noticeEmail(full, user);
                jobs.push(sendEmail({ ...email, to: user.usrEmail, notificationId: notice.Id }));
            }
        }

        for (const result of await Promise.all(jobs)) counts[result.ok ? "sent" : "failed"] += 1;
    } catch (error) {
        // Reading the recipients failed: the NCR and its notices are already saved, so only log it
        console.error("Notice emails could not be sent:", error);
    }
    return counts;
}
