import { db } from "./index.js";


// == Access Methods for NCR DB

// == Stage is not a column — it is the hstToStage of the newest history row that has one
export const STAGE_SQL = `(SELECT hstToStage FROM ncr_history
                    WHERE hstNCRId = ncr.Id AND hstToStage IS NOT NULL
                    ORDER BY hstTimestamp DESC, Id DESC LIMIT 1)`;

// == Gets All NCRS as list summaries (newest first), optionally filtered. Every filter is optional and they combine with AND
export function listNcrs({ status, stage, processType, supplierId, search, from, to, limit } = {}) {
    const where = [];
    const params = {};
    if (status) { where.push("ncr.ncrStatus = @status"); params.status = status; }
    if (stage) { where.push(`${STAGE_SQL} = @stage`); params.stage = stage; }
    if (processType) { where.push("ncr.ncrProcessType = @processType"); params.processType = processType; }
    if (supplierId) { where.push("ncr.ncrSupplierId = @supplierId"); params.supplierId = Number(supplierId); }
    if (from) { where.push("ncr.ncrQualityDate >= @from"); params.from = from; }
    if (to) { where.push("ncr.ncrQualityDate <= @to"); params.to = to; }
    if (search) {
        // LIKE ignores upper/lower case for plain letters in SQLite
        where.push(`(ncr.ncrNumber LIKE @q OR supplier.supName LIKE @q OR product.prodSAPNumber LIKE @q
                     OR product.prodDescription LIKE @q OR ncr.ncrPOProductionNo LIKE @q OR ncr.ncrSalesOrderNo LIKE @q)`);
        params.q = `%${search}%`;
    }
    if (limit) params.limit = Number(limit);

    const sql = `SELECT ncr.Id, ncr.ncrNumber, ncr.ncrStatus, ${STAGE_SQL} AS ncrStage, ncr.ncrProcessType,
                        supplier.Id AS supId, supplier.supName,
                        product.Id AS prodId, product.prodSAPNumber, product.prodDescription,
                        ncr.ncrPOProductionNo, ncr.ncrSalesOrderNo, ncr.ncrQuantityDefective,
                        ncr.ncrQualityDate, ncr.ncrCreatedAt, ncr.ncrUpdatedAt
                 FROM ncr
                 LEFT JOIN supplier ON supplier.Id = ncr.ncrSupplierId
                 JOIN product ON product.Id = ncr.ncrProductId
                 ${where.length ? "WHERE " + where.join(" AND ") : ""}
                 ORDER BY ncr.ncrCreatedAt DESC
                 ${limit ? "LIMIT @limit" : ""}`;

    // == Reshape each flat row into the summary shape from docs/api-contract.md
    return db.prepare(sql).all(params).map(({ supId, supName, prodId, prodSAPNumber, prodDescription, ...row }) => ({
        ...row,
        supplier: supId === null ? null : { Id: supId, supName },
        product: { Id: prodId, prodSAPNumber, prodDescription },
    }));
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
