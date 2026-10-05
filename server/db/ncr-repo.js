import { db } from "./index.js";


// == Access Methods for NCR DB
const ncr_defaults = {
    ncrNumber: "2026-000", 
    ncrIsoDocumentId: 1,
    ncrProcessType: "Supplier or Rec-Insp",
    ncrSupplierId: 1,
    ncrProductId: 1,
    ncrPOProductionNo: "PO-0000",
    ncrSalesOrderNo: "SO-0000",
    ncrQuantityReceived: 1,
    ncrQuantityDefective: 1,
    ncrDefectDescription: "Placeholder NCR",
    ncrItemMarked: 0,
    ncrEngineeringRequired: 0,
    ncrQualityUserId: 1,
    ncrQualityDate: "2026-01-01",
    ncrStatus: "Active",
    ncrCreatedAt: "2026-01-01T00:00:00Z",
    ncrCreatedByUserId: 1,
    ncrUpdatedAt: "2026-01-01T00:00:00Z",
    ncrUpdatedByUserId: 1,
};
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

// == Used when building to generate a New NCR number (UNQIUE)
export function getNextNcrNumber() {
    const year = new Date().getUTCFullYear();
    const lastNumber = GetLastNumberForYear(year);
    const nextSequence = lastNumber ? Number(lastNumber.split("-")[1]) + 1 : 1;
    return `${year}-${String(nextSequence).padStart(3, "0")}`;
}

// == Inserts an NCR using schema-matched values and returns its row id
export function InsertNcr(ncrData = {}) {
    const sql = `INSERT INTO ncr (ncrNumber, ncrIsoDocumentId, ncrProcessType, ncrSupplierId, ncrProductId, ncrPOProductionNo, ncrSalesOrderNo, ncrQuantityReceived, ncrQuantityDefective, ncrDefectDescription, ncrItemMarked, ncrEngineeringRequired, ncrQualityUserId, ncrQualityDate, ncrStatus, ncrCreatedAt, ncrCreatedByUserId, ncrUpdatedAt, ncrUpdatedByUserId)
                 VALUES (@ncrNumber, @ncrIsoDocumentId, @ncrProcessType, @ncrSupplierId, @ncrProductId, @ncrPOProductionNo, @ncrSalesOrderNo, @ncrQuantityReceived, @ncrQuantityDefective, @ncrDefectDescription, @ncrItemMarked, @ncrEngineeringRequired, @ncrQualityUserId, @ncrQualityDate, @ncrStatus, @ncrCreatedAt, @ncrCreatedByUserId, @ncrUpdatedAt, @ncrUpdatedByUserId)`;
    if(Object.keys(ncrData).length === 0){
        return db.prepare(sql).run(ncr_defaults)
    }
    // == ADD VALIDATION FOR NON EXISTSTANT TABLES

    return db.prepare(sql).run(ncrData)
}

// == Updates Exisiting NCR if None updates nothing
export function UpdateNcr(id, ncrData = {}) {

    const sql = `UPDATE ncr SET ncrProcessType = @ncrProcessType, 
    ncrSupplierId = @ncrSupplierId, 
    ncrProductId = @ncrProductId,
    ncrPOProductionNo = @ncrPOProductionNo, 
    ncrSalesOrderNo = @ncrSalesOrderNo, 
    ncrQuantityReceived = @ncrQuantityReceived, 
    ncrQuantityDefective = @ncrQuantityDefective, 
    ncrDefectDescription = @ncrDefectDescription, 
    ncrItemMarked = @ncrItemMarked, 
    ncrEngineeringRequired = @ncrEngineeringRequired, 
    ncrQualityUserId = @ncrQualityUserId, 
    ncrQualityDate = @ncrQualityDate, 
    ncrStatus = @ncrStatus, 
    ncrUpdatedAt = @ncrUpdatedAt, 
    ncrUpdatedByUserId = 
    @ncrUpdatedByUserId 
    WHERE Id = @id`;

    if(Object.keys(ncrData) === 0){
        return "No Data";
    }
    let result = db.prepare(sql).run(ncrData)

    return result.changes;
}


// == Selects Highest NCR Number for a given year, returns null if none found (USED BY TUMEE FOR RANDOM NUMBER GEN)
export function GetLastNumberForYear(year) {
    const sql = `SELECT ncrNumber FROM ncr WHERE ncrNumber LIKE @year || '-%' ORDER BY ncrNumber DESC LIMIT 1`;
    const result = db.prepare(sql).get({ year: String(year) });
    return result ? result.ncrNumber : null;
}

console.log(InsertNcr());
