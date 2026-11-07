// Finds who is making each request and applies the access rules in ./access.js.
// Order: the session cookie, then (development only) the X-Demo-User-Id header and the fixed demo user.
// The demo fallback keeps `requests.http` working without signing in. It is OFF unless
// ALLOW_DEMO_USER=true is set (in .env, never on Vercel).

import { fail } from "./respond.js";
import { checkAccess } from "./access.js";
import { findSessionUserId } from "../db/session-repo.js";
import { getActiveUserById } from "../db/user-repo.js";

export const SESSION_COOKIE = "ncr_session";
export const DEMO_USER_ID = 1; // Sam Lee (Quality)

const demoAllowed = () => process.env.ALLOW_DEMO_USER === "true";

export function readCookie(request, name) {
  for (const part of String(request.headers.cookie ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

// The signed-in user; with ALLOW_DEMO_USER=true also the demo header user or the fixed demo user. Otherwise null.
async function findCurrentUser(request) {
  const sessionUserId = await findSessionUserId(readCookie(request, SESSION_COOKIE));
  if (sessionUserId) {
    const user = await getActiveUserById(sessionUserId);
    if (user) return { user, viaSession: true };
  }
  if (!demoAllowed()) return { user: null, viaSession: false };
  const demoHeader = request.headers["x-demo-user-id"];
  if (demoHeader) {
    const user = await getActiveUserById(demoHeader);
    if (user) return { user, viaSession: false };
  }
  return { user: await getActiveUserById(DEMO_USER_ID), viaSession: false };
}

export function registerCurrentUser(app) {
  app.decorateRequest("currentUser", null);
  app.decorateRequest("signedIn", false);

  app.addHook("onRequest", async (request, reply) => {
    if (!request.url.startsWith("/api/")) return;

    const { user, viaSession } = await findCurrentUser(request);
    request.currentUser = user;
    request.signedIn = viaSession;

    const denied = checkAccess(user, request.method, request.url.split("?")[0]);
    if (denied) return reply.code(denied.code).send(fail({ _form: denied.message }));
  });
}
