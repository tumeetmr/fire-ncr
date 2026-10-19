import { db } from "./index.js";
import { listHistoryForNCR } from "./history-repo.js";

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
                        ncr.ncrPOProductionNo, ncr.ncrSalesOrderNo, ncr.ncrQuantityReceived, ncr.ncrQuantityDefective,
                        ncr.ncrDefectDescription,
                        ncr.ncrQualityDate, ncr.ncrCreatedAt, ncr.ncrUpdatedAt,
                        qualityUser.Id AS usrId, qualityUser.usrFirstName, qualityUser.usrLastName,
                        replacement.Id AS repId, replacement.ncrNumber AS repNumber,
                        (SELECT hstTimestamp FROM ncr_history
                         WHERE hstNCRId = ncr.Id AND hstToStatus = 'Closed'
                         ORDER BY hstTimestamp DESC, Id DESC LIMIT 1) AS ncrClosedAt
                 FROM ncr
                 LEFT JOIN supplier ON supplier.Id = ncr.ncrSupplierId
                 JOIN product ON product.Id = ncr.ncrProductId
                 JOIN app_user AS qualityUser ON qualityUser.Id = ncr.ncrQualityUserId
                 LEFT JOIN ncr AS replacement ON replacement.Id = ncr.ncrReplacementId
                 ${where.length ? "WHERE " + where.join(" AND ") : ""}
                 ORDER BY ncr.ncrCreatedAt DESC
                 ${limit ? "LIMIT @limit" : ""}`;

    // == Reshape each flat row into the summary shape from docs/api-contract.md
    return db.prepare(sql).all(params).map(({ supId, supName, prodId, prodSAPNumber, prodDescription,
                                                usrId, usrFirstName, usrLastName, repId, repNumber, ...row }) => ({
        ...row,
        supplier: supId === null ? null : { Id: supId, supName },
        product: { Id: prodId, prodSAPNumber, prodDescription },
        qualityUser: { Id: usrId, usrFirstName, usrLastName },
        replacement: repId === null ? null : { Id: repId, ncrNumber: repNumber },
    }));
}

// == Returns the NCR with the given id, or undefined if not found
export function getNcrById(id) {
    const sql = "SELECT * FROM ncr WHERE Id = @id";
    return db.prepare(sql).get({ id });
}

// == Returns the whole NCR for the details page (shape in docs/api-contract.md under GET /api/ncrs/:id), or undefined if not found
export function getNcrDetail(id) {
    const sql = `SELECT ncr.*, ${STAGE_SQL} AS ncrStage,
                        supplier.Id AS supId, supplier.supName,
                        product.Id AS prodId, product.prodSAPNumber, product.prodDescription,
                        qualityUser.Id AS usrId, qualityUser.usrFirstName, qualityUser.usrLastName,
                        iso.isoDocumentNo, iso.isoTitle, iso.isoAuthor, iso.isoDocumentDate,
                        iso.isoApprovedBy, iso.isoRevisionNo, iso.isoRevisionDate
                 FROM ncr
                 LEFT JOIN supplier ON supplier.Id = ncr.ncrSupplierId
                 LEFT JOIN product ON product.Id = ncr.ncrProductId
                 LEFT JOIN app_user AS qualityUser ON qualityUser.Id = ncr.ncrQualityUserId
                 LEFT JOIN iso_document AS iso ON iso.Id = ncr.ncrIsoDocumentId
                 WHERE ncr.Id = @id`;
    const row = db.prepare(sql).get({ id: Number(id) });
    if (!row) return undefined;

    const { supId, supName, prodId, prodSAPNumber, prodDescription, usrId, usrFirstName, usrLastName,
            isoDocumentNo, isoTitle, isoAuthor, isoDocumentDate, isoApprovedBy, isoRevisionNo, isoRevisionDate,
            ...ncr } = row;

    // == Engineering row with the engineer's name; null when not started (and always null when engineering is not required)
    const engSql = `SELECT eng.*, engineer.Id AS usrId, engineer.usrFirstName, engineer.usrLastName
                    FROM ncr_engineering AS eng
                    LEFT JOIN app_user AS engineer ON engineer.Id = eng.engEngineerUserId
                    WHERE eng.engNCRId = @id`;
    const engRow = ncr.ncrEngineeringRequired ? db.prepare(engSql).get({ id: ncr.Id }) : undefined;
    let engineering = null;
    if (engRow) {
        const { usrId: engUsrId, usrFirstName: engFirst, usrLastName: engLast, ...eng } = engRow;
        engineering = {
            ...eng,
            engineerUser: engUsrId == null ? null : { Id: engUsrId, usrFirstName: engFirst, usrLastName: engLast },
        };
    }

    return {
        ...ncr,
        supplier: supId == null ? null : { Id: supId, supName },
        product: prodId == null ? null : { Id: prodId, prodSAPNumber, prodDescription },
        qualityUser: usrId == null ? null : { Id: usrId, usrFirstName, usrLastName },
        isoDocument: isoDocumentNo == null ? null
            : { isoDocumentNo, isoTitle, isoAuthor, isoDocumentDate, isoApprovedBy, isoRevisionNo, isoRevisionDate },
        engineering,
        history: listHistoryForNCR(ncr.Id),
    };
}

// == Returns the NCR's current stage (newest history row with a hstToStage), or undefined if none
export function getNcrStage(id) {
    const sql = `SELECT ${STAGE_SQL} AS ncrStage FROM ncr WHERE Id = @id`;
    return db.prepare(sql).get({ id: Number(id) })?.ncrStage ?? undefined;
}

// == Returns the NCR's engineering row, or undefined if it has not been started
export function getNcrEngineering(ncrId) {
    const sql = "SELECT * FROM ncr_engineering WHERE engNCRId = @ncrId";
    return db.prepare(sql).get({ ncrId: Number(ncrId) });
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

// == Audit columns the server sets itself, never taken from ncrData
const ncr_audit_keys = ["ncrCreatedAt", "ncrCreatedByUserId", "ncrUpdatedAt", "ncrUpdatedByUserId"];

// == Updates an existing NCR and returns the number of changed rows (0 when there is nothing to update)
export function UpdateNcr(id, ncrData = {}, userId) {

    // == Only keep known columns, minus the audit ones
    const keys = Object.keys(ncrData).filter(k => k in ncr_defaults && !ncr_audit_keys.includes(k))

    if(isNaN(id)){
        return {"ok" : false, "errors" : {"UpdateError" : "ID must be a number"}};
    }

    // == Determines if the Object has Any keys if none return
    if(keys.length === 0){
        return {"ok" : false, "errors" : {"UpdateError" : "Cannot Update NCR Fields Missing"}};
    }

    // == Finds and Picks from the ncrData object based on the keys found 
    const picked = Object.fromEntries(keys.map(k => [k, ncrData[k]]))

    // == ADDED: Audit tracking as required
    picked.ncrUpdatedAt = new Date().toISOString();
    picked.ncrUpdatedByUserId = Number(userId);

    const UpdateClause = Object.keys(picked).map(k => `${k} = @${k}`).join(', ') // == Creates Dynamic Query from picked Data

    const sql = `UPDATE ncr SET ${UpdateClause}
    WHERE Id = @Id`;

    // == FIXED: Removed SQL Injection Code and replaced with proper usage
    const result = db.prepare(sql).run({ ...picked, Id: Number(id) })

    return result.changes;
}

// == Columns of ncr_engineering that can be saved (engNCRId comes from the address, never the body)
const engineering_keys = ["engDisposition", "engDispositionSteps", "engCustomerNotify", "engDrawingUpdate",
    "engOriginalRev", "engUpdatedRev", "engRevisionDate", "engEngineerUserId", "engDate"];

// == Creates the NCR's engineering row the first time, then updates only the fields sent
export function SaveNcrEngineering(ncrId, engData = {}) {
    const picked = Object.fromEntries(Object.keys(engData)
        .filter(k => engineering_keys.includes(k))
        .map(k => [k, engData[k]]));
    const keys = Object.keys(picked);

    const UpdateClause = keys.length
        ? `DO UPDATE SET ${keys.map(k => `${k} = excluded.${k}`).join(', ')}`
        : "DO NOTHING";

    const sql = `INSERT INTO ncr_engineering (engNCRId${keys.map(k => `, ${k}`).join('')})
                 VALUES (@engNCRId${keys.map(k => `, @${k}`).join('')})
                 ON CONFLICT (engNCRId) ${UpdateClause}`;

    return db.prepare(sql).run({ ...picked, engNCRId: Number(ncrId) }).changes;
}

// == Selects Highest NCR Number for a given year, returns null if none found (USED BY TUMEE FOR RANDOM NUMBER GEN)
export function GetLastNumberForYear(year) {
    const sql = `SELECT ncrNumber FROM ncr WHERE ncrNumber LIKE @year || '-%' ORDER BY ncrNumber DESC LIMIT 1`;
    const result = db.prepare(sql).get({ year: String(year) });
    return result ? result.ncrNumber : null;
}
