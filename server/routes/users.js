// The Users page (P3-6): an Administrator adds people, chooses their groups, resets passwords and
// turns accounts off. Only Administrators get here (ROLE_RULES in server/lib/access.js).
// Shapes and messages: docs/api-contract.md → Users. Never put a password or hash in a response or a log line.

import { ok, fail } from "../lib/respond.js";
import { transaction } from "../db/index.js";
import { hashPassword } from "../lib/password.js";
import { ADMINISTRATOR } from "../lib/access.js";
import { validateNewUser, validateTemporaryPassword, groupsError, EMAIL_TAKEN } from "../lib/validation.js";
import { emailExists, insertUser, listUsersWithGroups, getUserById, updateUserGroups, setUserActive, setPassword } from "../db/user-repo.js";
import { deleteSessionsForUser } from "../db/session-repo.js";
import { sendEmail, accountEmail } from "../lib/email.js";

// An Administrator cannot lock themselves out; another Administrator has to do it
const KEEP_OWN_ADMIN = "You cannot remove your own Administrator group. Ask another Administrator.";
const KEEP_OWN_ACCOUNT = "You cannot turn off your own account. Ask another Administrator.";
const KEEP_OWN_PASSWORD = "You cannot reset your own password here. Ask another Administrator.";

const badRequest = (reply, errors) => reply.code(400).send(fail(errors));
const notFound = (reply, id) => reply.code(404).send(fail({ _form: `User ${id} was not found` }));
const hasErrors = (errors) => Object.keys(errors).length > 0;

// PATCH body: groups (a list), usrActive (0 or 1), or both
function changeErrors(body) {
  const errors = {};
  if (body.groups === undefined && body.usrActive === undefined) errors._form = "Send groups, usrActive or both";
  if (body.groups !== undefined) {
    const error = groupsError(body.groups);
    if (error) errors.groups = error;
  }
  if (body.usrActive !== undefined && body.usrActive !== 0 && body.usrActive !== 1) errors.usrActive = "usrActive must be 0 or 1";
  return errors;
}

export default async function userRoutes(app) {
  app.get("/api/users", async () => ok(await listUsersWithGroups()));

  // A new user signs in with the temporary password and must choose their own first
  app.post("/api/users", async (request, reply) => {
    const body = request.body ?? {};
    const errors = validateNewUser(body);
    const email = String(body.usrEmail ?? "").trim();
    if (!errors.usrEmail && (await emailExists(email))) errors.usrEmail = EMAIL_TAKEN;
    if (hasErrors(errors)) return badRequest(reply, errors);

    const usrPasswordHash = await hashPassword(body.password);
    try {
      const user = await transaction(async (run) => {
        const userId = await insertUser({
          usrFirstName: String(body.usrFirstName).trim(),
          usrLastName: String(body.usrLastName).trim(),
          usrEmail: email,
          usrPasswordHash,
          usrMustChangePassword: 1,
        }, run);
        await updateUserGroups(userId, body.groups, run);
        return getUserById(userId, run);
      });
      // Committed: tell them (#520). Never the temporary password; a failed email is only logged (email_log).
      await sendEmail({ ...accountEmail(user), to: user.usrEmail });
      return reply.code(201).send(ok(user));
    } catch (error) {
      // Two adds with the same email at the same moment: the unique index lets only one in
      if (error.code === "23505") return badRequest(reply, { usrEmail: EMAIL_TAKEN });
      throw error;
    }
  });

  app.patch("/api/users/:id", async (request, reply) => {
    const { id } = request.params;
    const user = await getUserById(id);
    if (!user) return notFound(reply, id);

    const body = request.body ?? {};
    const errors = changeErrors(body);
    if (hasErrors(errors)) return badRequest(reply, errors);

    if (user.Id === request.currentUser.Id) {
      if (body.groups !== undefined && !body.groups.includes(ADMINISTRATOR)) return badRequest(reply, { groups: KEEP_OWN_ADMIN });
      if (body.usrActive === 0) return badRequest(reply, { usrActive: KEEP_OWN_ACCOUNT });
    }

    const updated = await transaction(async (run) => {
      if (body.groups !== undefined) await updateUserGroups(user.Id, body.groups, run);
      if (body.usrActive !== undefined) await setUserActive(user.Id, body.usrActive === 1, run);
      return getUserById(user.Id, run);
    });
    return ok(updated);
  });

  // A new temporary password: the user is signed out everywhere and must choose their own at the next sign-in
  app.post("/api/users/:id/reset-password", async (request, reply) => {
    const { id } = request.params;
    const user = await getUserById(id);
    if (!user) return notFound(reply, id);
    if (user.Id === request.currentUser.Id) return badRequest(reply, { _form: KEEP_OWN_PASSWORD });

    const body = request.body ?? {};
    const errors = validateTemporaryPassword(body);
    if (hasErrors(errors)) return badRequest(reply, errors);

    const usrPasswordHash = await hashPassword(body.password);
    const updated = await transaction(async (run) => {
      await setPassword(user.Id, usrPasswordHash, true, run);
      await deleteSessionsForUser(user.Id, run);
      return getUserById(user.Id, run);
    });
    return ok(updated);
  });
}
