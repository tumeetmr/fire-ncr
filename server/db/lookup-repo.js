import { db } from "./index.js";


// == Access Methods for the dropdown lists (GET /api/lookups)
// == Only the columns the dropdowns need are selected

// == Gets all suppliers, sorted by name
export function listSuppliers() {
    const sql = "SELECT Id, supName FROM supplier ORDER BY supName";
    return db.prepare(sql).all();
}

// == Gets all products, sorted by SAP number
export function listProducts() {
    const sql = "SELECT Id, prodSAPNumber, prodDescription FROM product ORDER BY prodSAPNumber";
    return db.prepare(sql).all();
}

// == Gets active users only, sorted by name, each with the list of group names they belong to
export function listUsers() {
    const sql = `SELECT app_user.Id, app_user.usrFirstName, app_user.usrLastName, app_user.usrEmail,
                        GROUP_CONCAT(user_group.grpName) AS groups
                 FROM app_user
                 LEFT JOIN user_group_member ON user_group_member.ugmUserId = app_user.Id
                 LEFT JOIN user_group ON user_group.Id = user_group_member.ugmGroupId
                 WHERE app_user.usrActive = 1
                 GROUP BY app_user.Id
                 ORDER BY app_user.usrLastName, app_user.usrFirstName`;

    // == GROUP_CONCAT gives "Quality,Administrator" (or null) — turn it into an array
    return db.prepare(sql).all().map((user) => ({
        ...user,
        groups: user.groups ? user.groups.split(",") : [],
    }));
}
