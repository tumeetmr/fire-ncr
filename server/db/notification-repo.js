import { query } from "./index.js";

// The shape the API returns (docs/api-contract.md -> GET /api/notifications)
function toNotice({ ncrId, ncrNumber, ncrStage, ncrStatus, userId, usrFirstName, usrLastName, ...row }) {
    return {
        ...row,
        ncr: { Id: ncrId, ncrNumber, ncrStage, ncrStatus },
        createdBy: { Id: userId, usrFirstName, usrLastName },
    };
}

const SELECT_NOTICE = `SELECT n.Id, n.notType, n.notMessage, n.notCreatedAt, n.notReadAt,
                              r.Id AS ncrId, r.ncrNumber, r.ncrStatus,
                              (SELECT hstToStage FROM ncr_history
                               WHERE hstNCRId = r.Id AND hstToStage IS NOT NULL
                               ORDER BY hstTimestamp DESC, Id DESC LIMIT 1) AS ncrStage,
                              u.Id AS userId, u.usrFirstName, u.usrLastName
                       FROM notification n
                       JOIN ncr r ON r.Id = n.notNCRId
                       JOIN app_user u ON u.Id = n.notCreatedByUserId`;

// == The Id of a group by grpName (e.g. "Engineering"), or null. Pass run to join a transaction
export async function getGroupId(name, run = query) {
    const rows = await run("SELECT Id FROM user_group WHERE grpName = $1", [name]);
    return rows[0]?.Id ?? null;
}

// == Insert a notice for a group. Pass run (from transaction) to join a transaction
export async function insertNotification(row, run = query) {
    const sql = `INSERT INTO notification (
                    notNCRId, notGroupId, notType, notMessage, notCreatedByUserId, notCreatedAt
                 ) VALUES ($1, $2, $3, $4, $5, $6)
                 RETURNING Id`;
    const rows = await run(sql, [
        row.notNCRId,
        row.notGroupId,
        row.notType,
        row.notMessage,
        row.notCreatedByUserId,
        row.notCreatedAt ?? new Date().toISOString(),
    ]);

    return rows[0].Id;
}

// == One notice for each group that works on a stage (STAGE_GROUPS in server/lib/workflow.js), e.g. Purchasing
// == is the Operations and Procurement groups. row is insertNotification's row without notGroupId.
export async function insertNotificationForGroups(groups, row, run = query) {
    for (const group of groups) {
        await insertNotification({ ...row, notGroupId: await getGroupId(group, run) }, run);
    }
}

// == Notices for one group (by grpName), newest first. unread: true -> only notices with no notReadAt
export async function listNotifications({ group, unread = false }) {
    const sql = `${SELECT_NOTICE}
                 JOIN user_group g ON g.Id = n.notGroupId
                 WHERE g.grpName = $1
                   ${unread ? "AND n.notReadAt IS NULL" : ""}
                 ORDER BY n.notCreatedAt DESC, n.Id DESC`;

    const rows = await query(sql, [group]);
    return rows.map(toNotice);
}

// == Marks one notice read (keeps the first read time). Returns the notice, or null if it does not exist
export async function markNotificationRead(id) {
    const rows = await query(
        `UPDATE notification SET notReadAt = COALESCE(notReadAt, $2) WHERE Id = $1 RETURNING Id`,
        [Number(id), new Date().toISOString()]
    );
    if (rows.length === 0) return null;

    const [notice] = await query(`${SELECT_NOTICE} WHERE n.Id = $1`, [rows[0].Id]);
    return toNotice(notice);
}
