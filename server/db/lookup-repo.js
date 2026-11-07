import { query } from "./index.js";


// == Access Methods for the dropdown lists (GET /api/lookups)
// == Only the columns the dropdowns need are selected

// == Gets all suppliers, sorted by name
export function listSuppliers() {
    return query("SELECT Id, supName FROM supplier ORDER BY supName");
}

// == Gets all products, sorted by SAP number
export function listProducts() {
    return query("SELECT Id, prodSAPNumber, prodDescription FROM product ORDER BY prodSAPNumber");
}

// == Gets active users only, sorted by name, each with the list of group names they belong to
export async function listUsers() {
    const sql = `SELECT app_user.Id, app_user.usrFirstName, app_user.usrLastName, app_user.usrEmail,
                        COALESCE(array_agg(user_group.grpName ORDER BY user_group.grpName)
                                 FILTER (WHERE user_group.grpName IS NOT NULL), '{}') AS groups
                 FROM app_user
                 LEFT JOIN user_group_member ON user_group_member.ugmUserId = app_user.Id
                 LEFT JOIN user_group ON user_group.Id = user_group_member.ugmGroupId
                 WHERE app_user.usrActive = 1
                 GROUP BY app_user.Id
                 ORDER BY app_user.usrLastName, app_user.usrFirstName`;

    return query(sql);
}
