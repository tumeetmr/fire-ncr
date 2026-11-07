import { query } from "./index.js";

// == Insert a History Row into the respective NCR. Pass run (from transaction) to join a transaction
export async function insertHistory(row, run = query) {
    const sql = `INSERT INTO ncr_history (
                    hstNCRId, hstUserId, hstAction, hstFromStage, hstToStage,
                    hstFromStatus, hstToStatus, hstTimestamp
                 ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                 RETURNING Id`;
    const rows = await run(sql, [
        row.hstNCRId,
        row.hstUserId,
        row.hstAction,
        row.hstFromStage ?? null,
        row.hstToStage ?? null,
        row.hstFromStatus ?? null,
        row.hstToStatus ?? null,
        row.hstTimestamp ?? new Date().toISOString(),
    ]);

    return rows[0].Id;
}

export async function listHistoryForNCR(ncrid) {
    const sql = `SELECT h.*, u.Id AS userId, u.usrFirstName, u.usrLastName
                 FROM ncr_history h
                 LEFT JOIN app_user u ON u.Id = h.hstUserId
                 WHERE h.hstNCRId = $1
                 ORDER BY h.hstTimestamp ASC, h.Id ASC`;

    const rows = await query(sql, [Number(ncrid)]);
    return rows.map(({ userId, usrFirstName, usrLastName, ...row }) => ({
        ...row,
        user: userId === null ? null : { Id: userId, usrFirstName, usrLastName },
    }));
}
