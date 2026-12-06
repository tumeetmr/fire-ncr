// Login, register, logout, "who am I" and Set your password. Rules and messages: docs/api-contract.md → Authentication.
// Never put a password, hash or token in a response, a log line or the history.

import { ok, fail } from "../lib/respond.js";
import { validateRegister, validateLogin, validateSetPassword, EMAIL_TAKEN } from "../lib/validation.js";
import { hashPassword, verifyPassword, DUMMY_HASH } from "../lib/password.js";
import { SESSION_COOKIE, readCookie } from "../lib/current-user.js";
import { NOT_SIGNED_IN } from "../lib/access.js";
import { createSession, deleteSession, SESSION_SECONDS, MAX_FAILED_LOGINS, countRecentFailures, recordFailure, clearFailures } from "../db/session-repo.js";
import { emailExists, findLoginByEmail, getActiveUserById, insertUser, setPassword } from "../db/user-repo.js";

const secure = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);

function setSessionCookie(reply, token) {
  reply.header("Set-Cookie", `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_SECONDS}${secure ? "; Secure" : ""}`);
}

function clearSessionCookie(reply) {
  reply.header("Set-Cookie", `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure ? "; Secure" : ""}`);
}

const BAD_LOGIN = "Email or password is wrong";

export default async function authRoutes(app) {
  app.post("/api/auth/register", async (request, reply) => {
    const body = request.body ?? {};
    const errors = validateRegister(body);
    const email = String(body.usrEmail ?? "").trim();
    if (!errors.usrEmail && (await emailExists(email))) errors.usrEmail = EMAIL_TAKEN;
    if (Object.keys(errors).length) return reply.code(400).send(fail(errors));

    let userId;
    try {
      userId = await insertUser({
        usrFirstName: String(body.usrFirstName).trim(),
        usrLastName: String(body.usrLastName).trim(),
        usrEmail: email,
        usrPasswordHash: await hashPassword(body.password),
      });
    } catch (error) {
      // Two sign-ups with the same email at the same moment: the unique index lets only one in
      if (error.code === "23505") return reply.code(400).send(fail({ usrEmail: EMAIL_TAKEN }));
      throw error;
    }

    setSessionCookie(reply, await createSession(userId));
    return reply.code(201).send(ok({ user: await getActiveUserById(userId) }));
  });

  app.post("/api/auth/login", async (request, reply) => {
    const body = request.body ?? {};
    const errors = validateLogin(body);
    if (Object.keys(errors).length) return reply.code(400).send(fail(errors));

    const email = String(body.usrEmail).trim().toLowerCase();
    if ((await countRecentFailures(email)) >= MAX_FAILED_LOGINS) {
      return reply.code(429).send(fail({ _form: "Too many tries. Wait a few minutes." }));
    }

    const login = await findLoginByEmail(email);
    // Always run one scrypt check, so an unknown email takes as long as a wrong password
    const passwordOk = await verifyPassword(body.password, login?.usrPasswordHash ?? DUMMY_HASH);
    if (!login || !login.usrPasswordHash || login.usrActive !== 1 || !passwordOk) {
      await recordFailure(email);
      return reply.code(401).send(fail({ _form: BAD_LOGIN }));
    }

    await clearFailures(email);
    setSessionCookie(reply, await createSession(login.Id));
    return ok({ user: await getActiveUserById(login.Id) });
  });

  app.post("/api/auth/logout", async (request, reply) => {
    await deleteSession(readCookie(request, SESSION_COOKIE));
    clearSessionCookie(reply);
    return ok({});
  });

  app.get("/api/auth/me", async (request, reply) => {
    if (!request.signedIn) return reply.code(401).send(fail({ _form: NOT_SIGNED_IN }));
    return ok({ user: request.currentUser });
  });

  // The signed-in user chooses their own password. After a temporary one from an Administrator,
  // this is the only thing they can do (server/lib/access.js); it clears usrMustChangePassword.
  app.post("/api/auth/set-password", async (request, reply) => {
    if (!request.signedIn) return reply.code(401).send(fail({ _form: NOT_SIGNED_IN }));
    const body = request.body ?? {};
    const errors = validateSetPassword(body);
    if (Object.keys(errors).length) return reply.code(400).send(fail(errors));

    const userId = request.currentUser.Id;
    await setPassword(userId, await hashPassword(body.password), false);
    return ok({ user: await getActiveUserById(userId) });
  });
}
