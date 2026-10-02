import { db } from "./index.js";


// == Access Methods for NCR DB

// == Gets All NCRS, optionally filtered by status and/or search term
export function listNcrs({ status, search } = {}) {
    const where = [];
    const params = {};
    if (status) { where.push("ncrStatus = @status"); params.status = status; }
    if (search) {
        where.push("(ncrNumber LIKE @q OR ncrPOProductionNo LIKE @q)");
        params.q = `%${search}%`;
    }
    const sql = `SELECT * FROM ncr ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY ncrCreatedAt DESC`;
    return db.prepare(sql).all(params);
}

// == Returns the NCR with the given id, or undefined if not found
export function getNcrById(id) {
    const sql = "SELECT * FROM ncr WHERE Id = @id";
    return db.prepare(sql).get({ id });
}

// == INSERTS a NCR into the DB takes a NCR object (keys match the ncr columns) and returns the last inserted row id
export function InsertNcr(ncr) {
    const sql = `INSERT INTO ncr (ncrNumber, ncrIsoDocumentId, ncrProcessType, ncrSupplierId, ncrProductId, ncrPOProductionNo, ncrSalesOrderNo, ncrQuantityReceived, ncrQuantityDefective, ncrDefectDescription, ncrItemMarked, ncrEngineeringRequired, ncrQualityUserId, ncrQualityDate, ncrStatus, ncrCreatedAt, ncrCreatedByUserId, ncrUpdatedAt, ncrUpdatedByUserId)
                 VALUES (@ncrNumber, @ncrIsoDocumentId, @ncrProcessType, @ncrSupplierId, @ncrProductId, @ncrPOProductionNo, @ncrSalesOrderNo, @ncrQuantityReceived, @ncrQuantityDefective, @ncrDefectDescription, @ncrItemMarked, @ncrEngineeringRequired, @ncrQualityUserId, @ncrQualityDate, @ncrStatus, @ncrCreatedAt, @ncrCreatedByUserId, @ncrUpdatedAt, @ncrUpdatedByUserId)`;
    const result = db.prepare(sql).run(ncr);
    return result.lastInsertRowid;
}

// == Updates an Existsing NCR takes a NCR object (keys match the ncr columns) as a argument and returns the number of rows updated
export function UpdateNcr(id, ncr) {
    const sql = `UPDATE ncr SET ncrProcessType = @ncrProcessType, ncrSupplierId = @ncrSupplierId, ncrProductId = @ncrProductId, ncrPOProductionNo = @ncrPOProductionNo, ncrSalesOrderNo = @ncrSalesOrderNo, ncrQuantityReceived = @ncrQuantityReceived, ncrQuantityDefective = @ncrQuantityDefective, ncrDefectDescription = @ncrDefectDescription, ncrItemMarked = @ncrItemMarked, ncrEngineeringRequired = @ncrEngineeringRequired, ncrQualityUserId = @ncrQualityUserId, ncrQualityDate = @ncrQualityDate, ncrStatus = @ncrStatus, ncrUpdatedAt = @ncrUpdatedAt, ncrUpdatedByUserId = @ncrUpdatedByUserId WHERE Id = @id`;
    const result = db.prepare(sql).run({ ...ncr, id });
    return result.changes;
}


// == Selects Highest NCR Number for a given year, returns null if none found (USED BY TUMEE FOR RANDOM NUMBER GEN)
export function GetLastNumberForYear(year) {
    const sql = `SELECT ncrNumber FROM ncr WHERE ncrNumber LIKE @year || '-%' ORDER BY ncrNumber DESC LIMIT 1`;
    const result = db.prepare(sql).get({ year: String(year) });
    return result ? result.ncrNumber : null;
}
