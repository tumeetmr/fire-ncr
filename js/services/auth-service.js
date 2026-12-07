// Sign in, register, sign out, "who am I" and Set your password (docs/api-contract.md → Authentication).
// The session lives in an httpOnly cookie, so no script ever sees the token.
import { get, post } from "./api-client.js";
import { HOME_PATH } from "./access.js";

// Which pages need a login or a role: js/services/access.js
export { LOGIN_PATH, REGISTER_PATH } from "./access.js";

let mePromise = null;

// The signed-in user ({ Id, usrFirstName, usrLastName, usrEmail, usrMustChangePassword, groups }) or null.
// Asked once per page load; every caller shares the answer.
export function getCurrentUser() {
    mePromise ??= get("/api/auth/me").then((res) => (res.ok ? res.data.user : null));
    return mePromise;
}

let configPromise = null;

// True when the demo tools are shown (GET /api/config: DEMO_MODE=true in the server's .env).
// The ONE place the browser reads the flag. Asked once per page load.
export function isDemoMode() {
    configPromise ??= get("/api/config").then((res) => res.ok && res.data.demoMode === true);
    return configPromise;
}

export const login = (data) => post("/api/auth/login", data);
export const register = (data) => post("/api/auth/register", data);
export const logout = () => post("/api/auth/logout", {});
export const setPassword = (data) => post("/api/auth/set-password", data);

// Only same-site paths, so ?next= cannot send someone to another website
export function safeNext(next) {
    return typeof next === "string" && /^\/(?![/\\])/.test(next) ? next : HOME_PATH;
}
