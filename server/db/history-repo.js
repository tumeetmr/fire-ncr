import { db } from "./index.js";

// == Insert a History Row into the respective NCR
export function insertHistory(row) {
    const sql = `INSERT INTO ncr_history (
                    hstNCRId, hstUserId, hstAction, hstFromStage, hstToStage,
                    hstFromStatus, hstToStatus, hstTimestamp
                 ) VALUES (
                    @hstNCRId, @hstUserId, @hstAction, @hstFromStage, @hstToStage,
                    @hstFromStatus, @hstToStatus, @hstTimestamp
                 )`;
    const result = db.prepare(sql).run({
        hstNCRId: row.hstNCRId,
        hstUserId: row.hstUserId,
        hstAction: row.hstAction,
        hstFromStage: row.hstFromStage ?? null,
        hstToStage: row.hstToStage ?? null,
        hstFromStatus: row.hstFromStatus ?? null,
        hstToStatus: row.hstToStatus ?? null,
        hstTimestamp: row.hstTimestamp ?? new Date().toISOString(),
    });

    return result.lastInsertRowid;
}


export function listHistoryForNCR(ncrid) {
    const sql = `SELECT h.*, u.Id AS userId, u.usrFirstName, u.usrLastName
                 FROM ncr_history h
                 LEFT JOIN app_user u ON u.Id = h.hstUserId
                 WHERE h.hstNCRId = @ncrId
                 ORDER BY h.hstTimestamp DESC, h.Id DESC`;

    return db.prepare(sql).all({ ncrId: ncrid }).map(({ userId, usrFirstName, usrLastName, ...row }) => ({
        ...row,
        user: userId === null ? null : { Id: userId, usrFirstName, usrLastName },
    }));
}

console.log(listHistoryForNCR(1));