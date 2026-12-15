import { query } from "./index.js";

// == Every email the app sends (server/lib/email.js writes one row per email, sent or failed)

// == How many rows the Users page Email log tab shows
export const EMAIL_LOG_LIMIT = 50;

// == Longest text each column takes (server/db/schema.sql), so a long error never makes the insert fail
const cut = (text, max) => (text == null ? null : String(text).slice(0, max));

// == One email. row: { emlNotificationId, emlTo, emlSubject, emlStatus, emlPreviewUrl, emlError }
export async function insertEmailLog(row) {
    const rows = await query(
        `INSERT INTO email_log (emlNotificationId, emlTo, emlSubject, emlStatus, emlPreviewUrl, emlError, emlCreatedAt)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING Id`,
        [
            row.emlNotificationId ?? null,
            cut(row.emlTo, 100),
            cut(row.emlSubject, 255),
            row.emlStatus,
            cut(row.emlPreviewUrl, 500),
            cut(row.emlError, 500),
            new Date().toISOString(),
        ]
    );
    return rows[0].Id;
}

// == The newest emails first (docs/api-contract.md -> GET /api/email-log)
export function listEmailLog(limit = EMAIL_LOG_LIMIT) {
    return query(
        `SELECT Id, emlNotificationId, emlTo, emlSubject, emlStatus, emlPreviewUrl, emlError, emlCreatedAt
         FROM email_log
         ORDER BY emlCreatedAt DESC, Id DESC
         LIMIT $1`,
        [limit]
    );
}
