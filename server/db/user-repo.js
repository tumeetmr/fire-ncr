import { query } from "./index.js";

// == Users for login. A "user object" is always { Id, usrFirstName, usrLastName, usrEmail, groups }.
// == The password hash is only ever returned by findLoginByEmail and never leaves the server.

const USER_COLUMNS = `app_user.Id, app_user.usrFirstName, app_user.usrLastName, app_user.usrEmail,
                      COALESCE(array_agg(user_group.grpName ORDER BY user_group.grpName)
                               FILTER (WHERE user_group.grpName IS NOT NULL), '{}') AS groups`;
const USER_JOINS = `FROM app_user
                    LEFT JOIN user_group_member ON user_group_member.ugmUserId = app_user.Id
                    LEFT JOIN user_group ON user_group.Id = user_group_member.ugmGroupId`;

// == An active user by id, or null
export async function getActiveUserById(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId < 1 || numericId > 2147483647) return null;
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
export async function insertUser({ usrFirstName, usrLastName, usrEmail, usrPasswordHash }) {
    const rows = await query(
        `INSERT INTO app_user (usrFirstName, usrLastName, usrEmail, usrActive, usrPasswordHash)
         VALUES ($1, $2, $3, 1, $4) RETURNING Id`,
        [usrFirstName, usrLastName, usrEmail, usrPasswordHash]
    );
    return rows[0].Id;
}
