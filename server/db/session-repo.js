import { createHash, randomBytes } from "node:crypto";
import { query } from "./index.js";

// == Sessions. The browser holds a random token; the database holds only its SHA-256 hash,
// == so a copy of the database cannot be used to sign in.

export const SESSION_HOURS = 8;
export const SESSION_SECONDS = SESSION_HOURS * 60 * 60;

const hashToken = (token) => createHash("sha256").update(token).digest("hex");

// == Starts a session for a user and returns the raw token (the only time it exists outside the cookie)
export async function createSession(userId) {
    const token = randomBytes(32).toString("hex");
    const now = new Date();
    const expires = new Date(now.getTime() + SESSION_SECONDS * 1000);
    await query(
        "INSERT INTO user_session (sesUserId, sesTokenHash, sesCreatedAt, sesExpiresAt) VALUES ($1, $2, $3, $4)",
        [userId, hashToken(token), now.toISOString(), expires.toISOString()]
    );
    return token;
}

// == The user id for a token, or null when it is unknown or expired (an expired row is deleted)
export async function findSessionUserId(token) {
    if (!token) return null;
    const rows = await query("SELECT sesUserId, sesExpiresAt FROM user_session WHERE sesTokenHash = $1", [hashToken(token)]);
    if (!rows.length) return null;
    if (new Date(rows[0].sesExpiresAt) <= new Date()) {
        await deleteSession(token);
        return null;
    }
    return rows[0].sesUserId;
}

export async function deleteSession(token) {
    if (!token) return;
    await query("DELETE FROM user_session WHERE sesTokenHash = $1", [hashToken(token)]);
}

// == Signs a user out everywhere (their account was turned off or their password was reset).
// == Pass a transaction's run to join it (server/db/index.js).
export async function deleteSessionsForUser(userId, run = query) {
    await run("DELETE FROM user_session WHERE sesUserId = $1", [userId]);
}

// == Failed sign-ins, counted per email in the database

export const MAX_FAILED_LOGINS = 5;
export const LOGIN_WINDOW_MINUTES = 15;

export async function countRecentFailures(email) {
    const since = new Date(Date.now() - LOGIN_WINDOW_MINUTES * 60 * 1000).toISOString();
    const rows = await query("SELECT COUNT(*)::int AS n FROM login_attempt WHERE lgaEmail = $1 AND lgaAt > $2", [email, since]);
    return rows[0].n;
}

export async function recordFailure(email) {
    await query("INSERT INTO login_attempt (lgaEmail, lgaAt) VALUES ($1, $2)", [email, new Date().toISOString()]);
}

// == A good sign-in wipes that email's failures; old rows from anyone are cleaned up too
export async function clearFailures(email) {
    const cutoff = new Date(Date.now() - LOGIN_WINDOW_MINUTES * 60 * 1000).toISOString();
    await query("DELETE FROM login_attempt WHERE lgaEmail = $1 OR lgaAt < $2", [email, cutoff]);
}
