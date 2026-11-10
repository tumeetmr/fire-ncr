import { query } from "./index.js";

// == Postgres refuses a non-number (or one too big for INTEGER) with an error, so those ids are treated as "not found"
function validId(id) {
    const n = Number(id);
    return Number.isInteger(n) && n >= 1 && n <= 2147483647;
}

// == Reshape a flat row (with the uploader's name joined in) into the shape from docs/api-contract.md
function toAttachment({ userId, usrFirstName, usrLastName, ...row }) {
    return { ...row, uploadedBy: userId === null ? null : { Id: userId, usrFirstName, usrLastName } };
}

const SELECT_SQL = `SELECT a.*, u.Id AS userId, u.usrFirstName, u.usrLastName
                    FROM ncr_attachment a
                    LEFT JOIN app_user u ON u.Id = a.attUploadedByUserId`;

// == Every attachment on one NCR, oldest first
export async function listAttachmentsForNCR(ncrId) {
    if (!validId(ncrId)) return [];
    const rows = await query(`${SELECT_SQL} WHERE a.attNCRId = $1 ORDER BY a.attUploadedDate ASC, a.Id ASC`, [Number(ncrId)]);
    return rows.map(toAttachment);
}

// == One attachment, only when it belongs to that NCR (so /ncrs/1/attachments/9 cannot reach NCR 2's file)
export async function getAttachment(ncrId, attachmentId) {
    if (!validId(ncrId) || !validId(attachmentId)) return null;
    const rows = await query(`${SELECT_SQL} WHERE a.Id = $1 AND a.attNCRId = $2`, [Number(attachmentId), Number(ncrId)]);
    return rows.length ? toAttachment(rows[0]) : null;
}

// == Inserts an attachment and returns its row id. Pass run (from transaction) to join a transaction
export async function insertAttachment(row, run = query) {
    const sql = `INSERT INTO ncr_attachment (
                    attNCRId, attType, attFileName, attLocation, attDescription,
                    attUploadedByUserId, attUploadedDate
                 ) VALUES ($1, $2, $3, $4, $5, $6, $7)
                 RETURNING Id`;
    const rows = await run(sql, [
        row.attNCRId,
        row.attType,
        row.attFileName ?? null,
        row.attLocation,
        row.attDescription ?? null,
        row.attUploadedByUserId,
        row.attUploadedDate ?? new Date().toISOString(),
    ]);

    return rows[0].Id;
}

// == Deletes one attachment row. Pass run (from transaction) to join a transaction
export async function deleteAttachment(attachmentId, run = query) {
    await run("DELETE FROM ncr_attachment WHERE Id = $1", [Number(attachmentId)]);
}
