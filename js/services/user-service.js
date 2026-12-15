// The Users page (docs/api-contract.md → Users). Administrators only; everyone else gets 403.
import { get, post, patch } from "./api-client.js";

export const listUsers = () => get("/api/users");
export const addUser = (data) => post("/api/users", data);
// changes: { groups }, { usrActive: 0 | 1 } or both
export const updateUser = (id, changes) => patch(`/api/users/${id}`, changes);
export const resetPassword = (id, password) => post(`/api/users/${id}/reset-password`, { password });

// A temporary password that is easy to read out: no 0/O or 1/l/I
const PASSWORD_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const TEMPORARY_LENGTH = 12;

export function generateTemporaryPassword() {
    const values = crypto.getRandomValues(new Uint32Array(TEMPORARY_LENGTH));
    return Array.from(values, (value) => PASSWORD_LETTERS[value % PASSWORD_LETTERS.length]).join("");
}

// The Users page Email log tab (P3-7): the last 50 emails, newest first. Administrators only.
export const listEmailLog = () => get("/api/email-log");
