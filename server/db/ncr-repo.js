import db from "./index.js";


// == Access Methods for NCR DB

// == Gets All NCRS, optionally filtered by status and/or search term
export function listNcrs({ status, search } = {}) {
    const where = [];
    const params = {};
    if (status) { where.push("status = @status"); params.status = status; }
    if (search) {
    where.push("(ncr_number LIKE @q OR po_number LIKE @q)");
    params.q = `%${search}%`;
}
    const sql = `SELECT * FROM ncr ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY created_at DESC`;
    return db.prepare(sql).all(params);
}

// == Returns the NCR with the given id, or undefined if not found
export function getNcrById(id) {
    const sql = "SELECT * FROM ncr WHERE id = @id";
    return db.prepare(sql).get({ id }) || undefined;
}

// == INSERTS a NCR into the DB takes a NCR object from seed.js and returns the last inserted row id
export function InsertNcr(ncr) {
    const sql = `INSERT INTO ncr (ncr_number, status, stage, process_type, supplier_id, product_id, po_number, sales_order_number, quantity_defective, quality_date, created_at, updated_at)
                 VALUES (@ncr_number, @status, @stage, @process_type, @supplier_id, @product_id, @po_number, @sales_order_number, @quantity_defective, @quality_date, @created_at, @updated_at)`;
    const result = db.prepare(sql).run(ncr);
    return result.lastInsertRowid;
}

// == Updates an Existsing NCR takes a NCR object from seed.js as a argument and returns the number of rows updated (Will depend on the amount of fields in the Object)
export function UpdateNcr(id, ncr) {
    const sql = `UPDATE ncr SET ncr_number = @ncr_number, status = @status, stage = @stage, process_type = @process_type, supplier_id = @supplier_id, product_id = @product_id, po_number = @po_number, sales_order_number = @sales_order_number, quantity_defective = @quantity_defective, quality_date = @quality_date, updated_at = @updated_at WHERE id = @id`;
    const result = db.prepare(sql).run({ ...ncr, id });
    return result.changes;
}


// == Selects Highest NCR Number for a given year, returns null if none found (USED BY TUMEE FOR RANDOM NUMBER GEN) 
export function GetLastNumberForYear(year) {
    const sql = `SELECT ncr_number FROM ncr WHERE ncr_number LIKE @year || '-%' ORDER BY ncr_number DESC LIMIT 1`;
    const result = db.prepare(sql).get({ year });
    return result ? result.ncr_number : null;
}