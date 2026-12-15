import { query } from "./index.js";
import { deleteSessionsForUser } from "./session-repo.js";

// == Users for login and the Users page. A "user object" is always
// == { Id, usrFirstName, usrLastName, usrEmail, usrMustChangePassword, groups }; the Users page also gets usrActive.
// == The password hash is only ever returned by findLoginByEmail and never leaves the server.
// == Functions that take `run` can join a transaction (server/db/index.js); they use query() otherwise.

const USER_COLUMNS = `app_user.Id, app_user.usrFirstName, app_user.usrLastName, app_user.usrEmail, app_user.usrMustChangePassword,
                      COALESCE(array_agg(user_group.grpName ORDER BY user_group.grpName)
                               FILTER (WHERE user_group.grpName IS NOT NULL), '{}') AS groups`;
const USER_JOINS = `FROM app_user
                    LEFT JOIN user_group_member ON user_group_member.ugmUserId = app_user.Id
                    LEFT JOIN user_group ON user_group.Id = user_group_member.ugmGroupId`;

// == Postgres refuses an id that is not a whole number or is too big for INTEGER, so those are "no such user"
const isUserId = (id) => Number.isInteger(id) && id >= 1 && id <= 2147483647;

// == An active user by id, or null
export async function getActiveUserById(id) {
    const numericId = Number(id);
    if (!isUserId(numericId)) return null;
    const rows = await query(
        `SELECT ${USER_COLUMNS} ${USER_JOINS} WHERE app_user.Id = $1 AND app_user.usrActive = 1 GROUP BY app_user.Id`,
        [numericId]
    );
    return rows[0] ?? null;
}

// == For sign-in: the id, hash and active flag of the user with this email (any capitalisation), or null
export async function findLoginByEmail(email) {
    const rows = await query(
        "SELECT Id, usrPasswordHash, usrActive FROM app_user WHERE lower(usrEmail) = lower($1)",
        [email]
    );
    return rows[0] ?? null;
}

export async function emailExists(email) {
    const rows = await query("SELECT 1 FROM app_user WHERE lower(usrEmail) = lower($1)", [email]);
    return rows.length > 0;
}

// == New accounts are active and in no group (read-only). Returns the new id.
// == An Administrator adding someone sets usrMustChangePassword to 1 (a temporary password).
export async function insertUser({ usrFirstName, usrLastName, usrEmail, usrPasswordHash, usrMustChangePassword = 0 }, run = query) {
    const rows = await run(
        `INSERT INTO app_user (usrFirstName, usrLastName, usrEmail, usrActive, usrPasswordHash, usrMustChangePassword)
         VALUES ($1, $2, $3, 1, $4, $5) RETURNING Id`,
        [usrFirstName, usrLastName, usrEmail, usrPasswordHash, usrMustChangePassword]
    );
    return rows[0].Id;
}

// == The Users page (Administrators only)

// == Every user, turned off ones too, sorted by name
export function listUsersWithGroups() {
    return query(
        `SELECT ${USER_COLUMNS}, app_user.usrActive ${USER_JOINS}
         GROUP BY app_user.Id
         ORDER BY app_user.usrLastName, app_user.usrFirstName`
    );
}

// == One user, active or not, or null
export async function getUserById(id, run = query) {
    const numericId = Number(id);
    if (!isUserId(numericId)) return null;
    const rows = await run(
        `SELECT ${USER_COLUMNS}, app_user.usrActive ${USER_JOINS} WHERE app_user.Id = $1 GROUP BY app_user.Id`,
        [numericId]
    );
    return rows[0] ?? null;
}

// == Puts the user in exactly these groups (names from user_group). Run it inside a transaction.
export async function updateUserGroups(userId, groupNames, run) {
    await run("DELETE FROM user_group_member WHERE ugmUserId = $1", [userId]);
    await run(
        `INSERT INTO user_group_member (ugmUserId, ugmGroupId)
         SELECT $1, Id FROM user_group WHERE grpName = ANY($2::text[])`,
        [userId, groupNames]
    );
}

// == Turns an account on or off. Turning it off signs the user out everywhere.
export async function setUserActive(userId, active, run = query) {
    await run("UPDATE app_user SET usrActive = $2 WHERE Id = $1", [userId, active ? 1 : 0]);
    if (!active) await deleteSessionsForUser(userId, run);
}

// == A new password hash. mustChange is true for a temporary password from an Administrator.
export async function setPassword(userId, passwordHash, mustChange, run = query) {
    await run(
        "UPDATE app_user SET usrPasswordHash = $2, usrMustChangePassword = $3 WHERE Id = $1",
        [userId, passwordHash, mustChange ? 1 : 0]
    );
}

// == Emails (server/lib/notify.js): the active users in one group (by user_group.Id), sorted by name.
// == Only what an email needs: no groups, never the password hash.
export function listActiveUsersInGroup(groupId, run = query) {
    return run(
        `SELECT app_user.Id, app_user.usrFirstName, app_user.usrLastName, app_user.usrEmail
         FROM app_user
         JOIN user_group_member ON user_group_member.ugmUserId = app_user.Id
         WHERE user_group_member.ugmGroupId = $1 AND app_user.usrActive = 1
         ORDER BY app_user.usrLastName, app_user.usrFirstName`,
        [groupId]
    );
}
