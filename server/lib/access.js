// Who may call what. This is the ONE place to change API access rules.
//
//   - Everything under /api/ needs a signed-in user, except PUBLIC_PREFIXES.
//   - ROLE_RULES add a role check on top (first matching rule wins).
//   - For one route only, use requireRoles(...) as a preHandler (see the bottom).
//
// A "roles" value is ANY_GROUP (member of at least one group) or a list of group names,
// e.g. ["Quality", "Engineering"] (member of at least one of them).
// The group names are GROUPS below (the user_group rows made by server/db/seed.js).
// The frontend has the same idea in js/services/access.js; keep the two in step.
//
// A user with a temporary password (usrMustChangePassword = 1) can only use /api/auth/* until they
// set their own (POST /api/auth/set-password).

import { fail } from "./respond.js";

export const ANY_GROUP = "any-group";
export const ADMINISTRATOR = "Administrator";
export const GROUPS = ["Quality", "Engineering", "Operations", "Procurement", ADMINISTRATOR];

const WRITE = ["POST", "PATCH", "PUT", "DELETE"];

// Open to signed-out visitors
export const PUBLIC_PREFIXES = ["/api/auth/", "/api/health", "/api/config"];

// Role checks on top of "signed in". Add a line here to lock a route down further, e.g.
//   { prefix: "/api/reports", methods: ["GET"], roles: ["Quality", "Administrator"] }
// (methods left out = every method)
export const ROLE_RULES = [
  { prefix: "/api/ncrs", methods: WRITE, roles: ANY_GROUP },
  { prefix: "/api/notifications", methods: WRITE, roles: ANY_GROUP },
  { prefix: "/api/users", roles: [ADMINISTRATOR] },
  { prefix: "/api/email-log", roles: [ADMINISTRATOR] },
];

export const NOT_SIGNED_IN = "Not signed in";
export const READ_ONLY = "You have read-only access";
export const NOT_ALLOWED = "You do not have access to this";
export const SET_PASSWORD_FIRST = "Set your password first";

export function hasRole(user, roles) {
  const groups = user?.groups ?? [];
  return roles === ANY_GROUP ? groups.length > 0 : roles.some((role) => groups.includes(role));
}

function denyForRoles(roles) {
  return roles === ANY_GROUP ? READ_ONLY : NOT_ALLOWED;
}

// null = allowed, otherwise { code, message }
export function checkAccess(user, method, path) {
  if (PUBLIC_PREFIXES.some((prefix) => path.startsWith(prefix))) return null;
  if (!user) return { code: 401, message: NOT_SIGNED_IN };
  if (user.usrMustChangePassword === 1) return { code: 403, message: SET_PASSWORD_FIRST };

  const rule = ROLE_RULES.find((r) => path.startsWith(r.prefix) && (!r.methods || r.methods.includes(method)));
  if (rule && !hasRole(user, rule.roles)) return { code: 403, message: denyForRoles(rule.roles) };
  return null;
}

// One route only: app.get("/api/x", { preHandler: requireRoles("Quality") }, handler)
// Call with no arguments to mean "any group".
export function requireRoles(...roles) {
  const needed = roles.length ? roles : ANY_GROUP;
  return async (request, reply) => {
    if (!request.currentUser) return reply.code(401).send(fail({ _form: NOT_SIGNED_IN }));
    if (!hasRole(request.currentUser, needed)) return reply.code(403).send(fail({ _form: denyForRoles(needed) }));
  };
}
