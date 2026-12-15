import { query, transaction } from "./index.js";
import { listHistoryForNCR } from "./history-repo.js";
import { appendHistory, ACTIONS, cancelledAction } from "../lib/audit.js";
import { displayStatus as workOutDisplayStatus, STAGE_DISPLAY_STATUS } from "../lib/workflow.js";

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
    ncrIsDraft: 0,
    ncrCreatedAt: "2026-01-01T00:00:00Z",
    ncrCreatedByUserId: 1,
    ncrUpdatedAt: "2026-01-01T00:00:00Z",
    ncrUpdatedByUserId: 1,
};

// == Postgres refuses a non-number (or one too big for INTEGER) with an error, so those ids are treated as "not found"
function validId(id) {
    const n = Number(id);
    return Number.isInteger(n) && n >= 1 && n <= 2147483647;
}

// == Stage is not a column — it is the hstToStage of the newest history row that has one
export const STAGE_SQL = `(SELECT hstToStage FROM ncr_history
                    WHERE hstNCRId = ncr.Id AND hstToStage IS NOT NULL
                    ORDER BY hstTimestamp DESC, Id DESC LIMIT 1)`;

// == True once Purchasing has completed its section (the details page's Purchasing chip)
export const PURCHASING_COMPLETE_SQL = `EXISTS (SELECT 1 FROM ncr_history
                    WHERE hstNCRId = ncr.Id AND hstAction = '${ACTIONS.sectionCompleted}' AND hstFromStage = 'Operations')`;

// == True once Quality has completed close-out (the last stage). A Closed NCR without it was closed early
// == (by hand, replaced or cancelled), so the screens can tell "all stages done" from "stopped part-way".
// == Before P3-12 Purchasing closed the NCR: its "Section completed" out of Operations went to no stage
// == (hstToStage NULL), and those NCRs count as closed out too.
export const CLOSEOUT_COMPLETE_SQL = `EXISTS (SELECT 1 FROM ncr_history
                    WHERE hstNCRId = ncr.Id AND hstAction = '${ACTIONS.sectionCompleted}'
                      AND (hstFromStage = 'Quality Close-out' OR (hstFromStage = 'Operations' AND hstToStage IS NULL)))`;

// == The section drafts that put a submitted NCR in someone's My drafts: the stage it waits at and the history
// == action its draft save writes. Keyed by section (also the value of ncrDraftSection).
const SECTION_DRAFTS = {
    engineering: { stage: "Engineering", action: ACTIONS.engineeringDraftSaved },
    purchasing: { stage: "Operations", action: ACTIONS.purchasingDraftSaved },
    closeout: { stage: "Quality Close-out", action: ACTIONS.closeoutDraftSaved },
};

// == Gets All NCRS as list summaries (newest first), optionally filtered. Every filter is optional and they combine with AND
// == Drafts are left out unless draft is given, and then it is only ever the user's (userId) own:
// ==   "mine": the NCRs the user created and has not submitted (ncrIsDraft = 1)
// ==   "engineering" / "purchasing" / "closeout": Active NCRs at that stage whose section the user saved as a draft
// ==                  since the NCR last arrived there (an "Engineering draft saved", "Purchasing draft saved" or
// ==                  "Close-out draft saved" history row after the newest stage row)
// ==   "all": all of them. With any of them, each row has ncrDraftSection: "quality", "engineering", "purchasing" or "closeout"
export async function listNcrs({ status, stages, processType, supplierId, search, from, to, limit, draft, userId, displayStatus } = {}) {
    const where = [];
    const params = [];
    // Adds a value to the list and returns its placeholder ($1, $2, ...)
    const param = (value) => { params.push(value); return `$${params.length}`; };
    if (draft) {
        const user = param(Number(userId));
        const qualityDraft = () => `(ncr.ncrIsDraft = 1 AND ncr.ncrCreatedByUserId = ${user})`;
        // A function, so its placeholders are only added when the clause is used
        const sectionDraft = (section) => `(ncr.ncrIsDraft = 0 AND ncr.ncrStatus = 'Active'
            AND ${STAGE_SQL} = ${param(SECTION_DRAFTS[section].stage)}
            AND EXISTS (SELECT 1 FROM ncr_history AS saved
                        WHERE saved.hstNCRId = ncr.Id AND saved.hstUserId = ${user}
                          AND saved.hstAction = ${param(SECTION_DRAFTS[section].action)}
                          AND saved.Id > (SELECT MAX(moved.Id) FROM ncr_history AS moved
                                          WHERE moved.hstNCRId = ncr.Id AND moved.hstToStage IS NOT NULL)))`;
        where.push(draft === "mine" ? qualityDraft()
            : draft in SECTION_DRAFTS ? sectionDraft(draft)
            : `(${[qualityDraft(), ...Object.keys(SECTION_DRAFTS).map(sectionDraft)].join(" OR ")})`);
    }
    else where.push("ncr.ncrIsDraft = 0");
    if (status) where.push(`ncr.ncrStatus = ${param(status)}`);
    if (stages?.length) where.push(`${STAGE_SQL} = ANY(${param(stages)})`);
    // displayStatus: Draft is the draft flag, Closed is the status, Cancelled is a Closed NCR with a cancel
    // reason (so Closed leaves those out), "With ..." is an Active NCR at that stage
    if (displayStatus === "Closed") where.push("ncr.ncrStatus = 'Closed' AND ncr.ncrCancelReason IS NULL");
    else if (displayStatus === "Cancelled") where.push("ncr.ncrStatus = 'Closed' AND ncr.ncrCancelReason IS NOT NULL");
    else if (displayStatus && displayStatus !== "Draft") {
        const wanted = Object.keys(STAGE_DISPLAY_STATUS).find((name) => STAGE_DISPLAY_STATUS[name] === displayStatus);
        where.push(`ncr.ncrStatus = 'Active' AND ${STAGE_SQL} = ${param(wanted)}`);
    }
    if (processType) where.push(`ncr.ncrProcessType = ${param(processType)}`);
    if (supplierId) where.push(`ncr.ncrSupplierId = ${param(Number(supplierId))}`);
    if (from) where.push(`ncr.ncrQualityDate >= ${param(from)}`);
    if (to) where.push(`ncr.ncrQualityDate <= ${param(to)}`);
    if (search) {
        // ILIKE ignores upper/lower case (plain LIKE does not in Postgres). ncrNumber is CHAR, so cast to text
        const q = param(`%${search}%`);
        where.push(`(ncr.ncrNumber::text ILIKE ${q} OR supplier.supName ILIKE ${q} OR product.prodSAPNumber ILIKE ${q}
                     OR product.prodDescription ILIKE ${q} OR ncr.ncrPOProductionNo ILIKE ${q} OR ncr.ncrSalesOrderNo ILIKE ${q}
                     OR ncr.ncrDefectDescription ILIKE ${q})`);
    }

    // Which section a draft row is a draft of (only when drafts were asked for)
    // (a submitted NCR is in the list as a draft only while it waits at that section's stage)
    const sectionByStage = Object.entries(SECTION_DRAFTS)
        .map(([section, { stage }]) => `WHEN ${STAGE_SQL} = '${stage}' THEN '${section}'`).join(" ");
    const draftSection = draft ? `CASE WHEN ncr.ncrIsDraft = 1 THEN 'quality' ${sectionByStage} END AS ncrDraftSection, ` : "";
    const sql = `SELECT ncr.Id, ncr.ncrNumber, ncr.ncrStatus, ncr.ncrIsDraft, ${draftSection}ncr.ncrCancelReason, ${STAGE_SQL} AS ncrStage,
                        ${PURCHASING_COMPLETE_SQL} AS ncrPurchasingComplete, ${CLOSEOUT_COMPLETE_SQL} AS ncrCloseoutComplete,
                        ncr.ncrProcessType,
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
                 LEFT JOIN product ON product.Id = ncr.ncrProductId
                 LEFT JOIN app_user AS qualityUser ON qualityUser.Id = ncr.ncrQualityUserId
                 LEFT JOIN ncr AS replacement ON replacement.Id = ncr.ncrReplacementId
                 ${where.length ? "WHERE " + where.join(" AND ") : ""}
                 ORDER BY ncr.ncrCreatedAt DESC, ncr.Id DESC
                 ${limit ? `LIMIT ${param(Number(limit))}` : ""}`;

    // == Reshape each flat row into the summary shape from docs/api-contract.md
    const rows = await query(sql, params);
    return rows.map(({ supId, supName, prodId, prodSAPNumber, prodDescription,
                                                usrId, usrFirstName, usrLastName, repId, repNumber, ...row }) => ({
        ...row,
        displayStatus: workOutDisplayStatus(row),
        supplier: supId === null ? null : { Id: supId, supName },
        product: prodId === null ? null : { Id: prodId, prodSAPNumber, prodDescription },
        qualityUser: usrId === null ? null : { Id: usrId, usrFirstName, usrLastName },
        replacement: repId === null ? null : { Id: repId, ncrNumber: repNumber },
    }));
}

// == Returns the NCR with the given id, or undefined if not found
export async function getNcrById(id) {
    if (!validId(id)) return undefined;
    const rows = await query("SELECT * FROM ncr WHERE Id = $1", [Number(id)]);
    return rows[0];
}

// == Returns the whole NCR for the details page (shape in docs/api-contract.md under GET /api/ncrs/:id), or undefined if not found
export async function getNcrDetail(id) {
    const sql = `SELECT ncr.*, ${STAGE_SQL} AS ncrStage, ${PURCHASING_COMPLETE_SQL} AS ncrPurchasingComplete,
                        ${CLOSEOUT_COMPLETE_SQL} AS ncrCloseoutComplete,
                        supplier.Id AS supId, supplier.supName,
                        product.Id AS prodId, product.prodSAPNumber, product.prodDescription,
                        qualityUser.Id AS usrId, qualityUser.usrFirstName, qualityUser.usrLastName,
                        iso.isoDocumentNo, iso.isoTitle, iso.isoAuthor, iso.isoDocumentDate,
                        iso.isoApprovedBy, iso.isoRevisionNo, iso.isoRevisionDate,
                        replacement.Id AS repId, replacement.ncrNumber AS repNumber,
                        replaced.Id AS replacedId, replaced.ncrNumber AS replacedNumber
                 FROM ncr
                 LEFT JOIN supplier ON supplier.Id = ncr.ncrSupplierId
                 LEFT JOIN product ON product.Id = ncr.ncrProductId
                 LEFT JOIN app_user AS qualityUser ON qualityUser.Id = ncr.ncrQualityUserId
                 LEFT JOIN iso_document AS iso ON iso.Id = ncr.ncrIsoDocumentId
                 LEFT JOIN ncr AS replacement ON replacement.Id = ncr.ncrReplacementId
                 LEFT JOIN LATERAL (SELECT Id, ncrNumber FROM ncr AS r WHERE r.ncrReplacementId = ncr.Id ORDER BY r.Id LIMIT 1) AS replaced ON TRUE
                 WHERE ncr.Id = $1`;
    if (!validId(id)) return undefined;
    const row = (await query(sql, [Number(id)]))[0];
    if (!row) return undefined;

    const { supId, supName, prodId, prodSAPNumber, prodDescription, usrId, usrFirstName, usrLastName,
            isoDocumentNo, isoTitle, isoAuthor, isoDocumentDate, isoApprovedBy, isoRevisionNo, isoRevisionDate,
            repId, repNumber, replacedId, replacedNumber,
            ...ncr } = row;

    // == Engineering row with the engineer's name; null when not started (and always null when engineering is not required)
    const engSql = `SELECT eng.*, engineer.Id AS usrId, engineer.usrFirstName, engineer.usrLastName
                    FROM ncr_engineering AS eng
                    LEFT JOIN app_user AS engineer ON engineer.Id = eng.engEngineerUserId
                    WHERE eng.engNCRId = $1`;
    const engRow = ncr.ncrEngineeringRequired ? (await query(engSql, [ncr.Id]))[0] : undefined;
    let engineering = null;
    if (engRow) {
        const { usrId: engUsrId, usrFirstName: engFirst, usrLastName: engLast, ...eng } = engRow;
        engineering = {
            ...eng,
            engineerUser: engUsrId == null ? null : { Id: engUsrId, usrFirstName: engFirst, usrLastName: engLast },
        };
    }

    // == Purchasing row with the Operations Manager's name; null when not started
    const purSql = `SELECT pur.*,
                           manager.Id AS managerId, manager.usrFirstName AS managerFirstName, manager.usrLastName AS managerLastName
                    FROM ncr_purchasing AS pur
                    LEFT JOIN app_user AS manager ON manager.Id = pur.purManagerUserId
                    WHERE pur.purNCRId = $1`;
    const purRow = (await query(purSql, [ncr.Id]))[0];
    let purchasing = null;
    if (purRow) {
        const { managerId, managerFirstName, managerLastName, ...pur } = purRow;
        purchasing = {
            ...pur,
            managerUser: managerId == null ? null : { Id: managerId, usrFirstName: managerFirstName, usrLastName: managerLastName },
        };
    }

    // == Close-out row with the inspector's name; null when not started
    const cloSql = `SELECT clo.*,
                           inspector.Id AS inspectorId, inspector.usrFirstName AS inspectorFirstName, inspector.usrLastName AS inspectorLastName
                    FROM ncr_closeout AS clo
                    LEFT JOIN app_user AS inspector ON inspector.Id = clo.cloInspectorUserId
                    WHERE clo.cloNCRId = $1`;
    const cloRow = (await query(cloSql, [ncr.Id]))[0];
    let closeout = null;
    if (cloRow) {
        const { inspectorId, inspectorFirstName, inspectorLastName, ...clo } = cloRow;
        closeout = {
            ...clo,
            inspectorUser: inspectorId == null ? null : { Id: inspectorId, usrFirstName: inspectorFirstName, usrLastName: inspectorLastName },
        };
    }

    return {
        ...ncr,
        displayStatus: workOutDisplayStatus(ncr),
        supplier: supId == null ? null : { Id: supId, supName },
        product: prodId == null ? null : { Id: prodId, prodSAPNumber, prodDescription },
        qualityUser: usrId == null ? null : { Id: usrId, usrFirstName, usrLastName },
        isoDocument: isoDocumentNo == null ? null
            : { isoDocumentNo, isoTitle, isoAuthor, isoDocumentDate, isoApprovedBy, isoRevisionNo, isoRevisionDate },
        // The NCR that replaced this one, and the NCR this one replaces (null when none)
        replacement: repId == null ? null : { Id: repId, ncrNumber: repNumber },
        replaces: replacedId == null ? null : { Id: replacedId, ncrNumber: replacedNumber },
        engineering,
        purchasing,
        closeout,
        history: await listHistoryForNCR(ncr.Id),
    };
}

// == Returns the NCR's current stage (newest history row with a hstToStage), or undefined if none
export async function getNcrStage(id) {
    const sql = `SELECT ${STAGE_SQL} AS ncrStage FROM ncr WHERE Id = $1`;
    if (!validId(id)) return undefined;
    return (await query(sql, [Number(id)]))[0]?.ncrStage ?? undefined;
}

// == Returns the NCR's engineering row, or undefined if it has not been started
export async function getNcrEngineering(ncrId) {
    if (!validId(ncrId)) return undefined;
    const rows = await query("SELECT * FROM ncr_engineering WHERE engNCRId = $1", [Number(ncrId)]);
    return rows[0];
}

// == Returns the NCR's purchasing row, or undefined if it has not been started
export async function getNcrPurchasing(ncrId) {
    if (!validId(ncrId)) return undefined;
    const rows = await query("SELECT * FROM ncr_purchasing WHERE purNCRId = $1", [Number(ncrId)]);
    return rows[0];
}

// == Returns the NCR's close-out row, or undefined if it has not been started
export async function getNcrCloseout(ncrId) {
    if (!validId(ncrId)) return undefined;
    const rows = await query("SELECT * FROM ncr_closeout WHERE cloNCRId = $1", [Number(ncrId)]);
    return rows[0];
}

// == Used when building to generate a New NCR number (UNQIUE)
export async function getNextNcrNumber(run = query) {
    const year = new Date().getUTCFullYear();
    const lastNumber = await GetLastNumberForYear(year, run);
    const nextSequence = lastNumber ? Number(lastNumber.split("-")[1]) + 1 : 1;
    return `${year}-${String(nextSequence).padStart(3, "0")}`;
}

// == Inserts an NCR using schema-matched values and returns its row id. Pass run (from transaction) to join a transaction
export async function InsertNcr(ncrData = {}, run = query) {
    const columns = Object.keys(ncr_defaults);
    const data = Object.keys(ncrData).length === 0 ? ncr_defaults : { ncrIsDraft: 0, ...ncrData };

    // == ADD VALIDATION FOR NON EXISTSTANT TABLES

    const sql = `INSERT INTO ncr (${columns.join(", ")})
                 VALUES (${columns.map((_, i) => `$${i + 1}`).join(", ")})
                 RETURNING Id`;
    const rows = await run(sql, columns.map((column) => data[column]));
    return rows[0].Id;
}

// == Columns the server sets itself (audit ones and the draft flag), never taken from ncrData
const ncr_audit_keys = ["ncrIsDraft", "ncrCreatedAt", "ncrCreatedByUserId", "ncrUpdatedAt", "ncrUpdatedByUserId"];

// == Updates an existing NCR and returns the number of changed rows (0 when there is nothing to update)
export async function UpdateNcr(id, ncrData = {}, userId, run = query) {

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

    const pickedKeys = Object.keys(picked);
    // == Creates Dynamic Query from picked Data (column names come from the allow-list above, values are $ parameters)
    const UpdateClause = pickedKeys.map((k, i) => `${k} = $${i + 1}`).join(', ')

    const sql = `UPDATE ncr SET ${UpdateClause}
    WHERE Id = $${pickedKeys.length + 1}
    RETURNING Id`;

    const rows = await run(sql, [...pickedKeys.map(k => picked[k]), Number(id)])

    return rows.length;
}

// == Columns of ncr_engineering that can be saved (engNCRId comes from the address, never the body)
const engineering_keys = ["engDisposition", "engDispositionSteps", "engCustomerNotify", "engDrawingUpdate",
    "engOriginalRev", "engUpdatedRev", "engRevisionDate", "engEngineerUserId", "engDate"];

// == Columns of ncr_purchasing that can be saved (purNCRId comes from the address, never the body)
const purchasing_keys = ["purDecision", "purCARRaised", "purCARNumber", "purFollowUpRequired", "purFollowUpType",
    "purFollowUpDate", "purReturnRequested", "purRMANumber", "purCarrierName", "purCarrierAccountNo", "purDisposeOnSite",
    "purReplacementDate", "purSapReturnDone", "purCreditExpected", "purBillSupplier", "purManagerUserId", "purDate"];

// == Columns of ncr_closeout that can be saved (cloNCRId comes from the address, never the body)
const closeout_keys = ["cloReinspectAcceptable", "cloInspectorUserId", "cloInspectDate"];

// == Creates a section's row (one per NCR) the first time, then updates only the allowed fields sent.
// == table, ncrColumn and allowed are fixed names from this file, never from the request.
async function saveSectionRow(table, ncrColumn, allowed, ncrId, data, run) {
    const picked = Object.fromEntries(Object.keys(data)
        .filter(k => allowed.includes(k))
        .map(k => [k, data[k]]));
    const keys = Object.keys(picked);

    const UpdateClause = keys.length
        ? `DO UPDATE SET ${keys.map(k => `${k} = excluded.${k}`).join(', ')}`
        : "DO NOTHING";

    const sql = `INSERT INTO ${table} (${ncrColumn}${keys.map(k => `, ${k}`).join('')})
                 VALUES ($1${keys.map((_, i) => `, $${i + 2}`).join('')})
                 ON CONFLICT (${ncrColumn}) ${UpdateClause}
                 RETURNING Id`;

    const rows = await run(sql, [Number(ncrId), ...keys.map(k => picked[k])]);
    return rows.length;
}

// == Creates the NCR's engineering row the first time, then updates only the fields sent
export function SaveNcrEngineering(ncrId, engData = {}, run = query) {
    return saveSectionRow("ncr_engineering", "engNCRId", engineering_keys, ncrId, engData, run);
}

// == Creates the NCR's purchasing row the first time, then updates only the fields sent
export function SaveNcrPurchasing(ncrId, purData = {}, run = query) {
    return saveSectionRow("ncr_purchasing", "purNCRId", purchasing_keys, ncrId, purData, run);
}

// == Creates the NCR's close-out row the first time, then updates only the fields sent
export function SaveNcrCloseout(ncrId, cloData = {}, run = query) {
    return saveSectionRow("ncr_closeout", "cloNCRId", closeout_keys, ncrId, cloData, run);
}

// == Selects Highest NCR Number for a given year, returns null if none found (USED BY TUMEE FOR RANDOM NUMBER GEN)
export async function GetLastNumberForYear(year, run = query) {
    const sql = "SELECT ncrNumber FROM ncr WHERE ncrNumber LIKE $1 ORDER BY ncrNumber DESC LIMIT 1";
    const rows = await run(sql, [`${year}-%`]);
    return rows.length ? rows[0].ncrNumber : null;
}

// == Clears the draft flag (used when Quality is submitted)
export async function ClearNcrDraft(id, run = query) {
    await run("UPDATE ncr SET ncrIsDraft = 0 WHERE Id = $1", [Number(id)]);
}

// hstAction is VARCHAR(50) and the history text is "Closed: " (8 characters) plus the reason
export const MAX_CLOSE_REASON = 42;

// == Locks an NCR for closing inside a transaction and returns its row with ncrStage (undefined if not found).
// == newNumber: also take the NCR-number lock, for when a replacement NCR will be made. Always the same order as
// == creating an NCR (number lock first, then the row lock), so a close and a create can never deadlock.
// == FOR UPDATE makes a second close of the same NCR wait, then see it is Closed.
export async function lockNcrForClose(id, { newNumber = false } = {}, run) {
    if (newNumber) await run("SELECT pg_advisory_xact_lock(451)");
    return (await run(`SELECT ncr.*, ${STAGE_SQL} AS ncrStage FROM ncr WHERE Id = $1 FOR UPDATE`, [Number(id)]))[0];
}

// == Closes an Active NCR and, when replace is true, opens a copy of its Quality fields as a new NCR (at Quality stage).
// == Everything is one transaction: its own, or the caller's when run is given (submitting close-out closes the NCR
// == in the same transaction that saves the section). Returns { ok: true, replacementId } (null when not replaced),
// == or { ok: false, code } where code is "notFound", "draft", "cancelled" or "closed".
export async function closeNcr(id, { replace = false, reason, userId, run } = {}) {
    if (!validId(id)) return { ok: false, code: "notFound" };
    if (!run) return transaction((tx) => closeNcr(id, { replace, reason, userId, run: tx }));

    const old = await lockNcrForClose(id, { newNumber: replace }, run);
    if (!old) return { ok: false, code: "notFound" };
    if (old.ncrIsDraft) return { ok: false, code: "draft" };
    if (old.ncrStatus === "Closed") return { ok: false, code: old.ncrCancelReason != null ? "cancelled" : "closed" };

    const now = new Date().toISOString();
    let replacementId = null;

    if (replace) {
        // The lock taken above stops the new number from clashing
        replacementId = await InsertNcr({
            ncrNumber: await getNextNcrNumber(run),
            ncrIsoDocumentId: old.ncrIsoDocumentId,
            ncrProcessType: old.ncrProcessType,
            ncrSupplierId: old.ncrSupplierId,
            ncrProductId: old.ncrProductId,
            ncrPOProductionNo: old.ncrPOProductionNo,
            ncrSalesOrderNo: old.ncrSalesOrderNo,
            ncrQuantityReceived: old.ncrQuantityReceived,
            ncrQuantityDefective: old.ncrQuantityDefective,
            ncrDefectDescription: old.ncrDefectDescription,
            ncrItemMarked: old.ncrItemMarked,
            ncrEngineeringRequired: old.ncrEngineeringRequired,
            ncrQualityUserId: old.ncrQualityUserId,
            ncrQualityDate: old.ncrQualityDate,
            ncrStatus: "Active",
            ncrIsDraft: 0,
            ncrCreatedAt: now,
            ncrCreatedByUserId: userId,
            ncrUpdatedAt: now,
            ncrUpdatedByUserId: userId,
        }, run);
    }

    await run(`UPDATE ncr SET ncrStatus = 'Closed', ncrReplacementId = $1, ncrUpdatedAt = $2, ncrUpdatedByUserId = $3
               WHERE Id = $4`, [replacementId, now, userId, old.Id]);

    // hstAction is VARCHAR(50), so the route limits reason to MAX_CLOSE_REASON characters
    await appendHistory({
        ncrId: old.Id, userId, action: reason ? `${ACTIONS.closed}: ${reason}` : ACTIONS.closed,
        fromStage: old.ncrStage, fromStatus: old.ncrStatus, toStatus: "Closed",
    }, run);
    if (replacementId) {
        await appendHistory({
            ncrId: replacementId, userId, action: ACTIONS.created, toStage: "Quality", toStatus: "Active",
        }, run);
    }

    return { ok: true, replacementId };
}

// == Cancels an Active NCR (Administrators only; the route checks). Option B from #449 D18: the NCR becomes
// == Closed with ncrCancelReason set, so the client's two statuses stay and "Cancelled" is a worked-out label.
// == The stage stays where it stopped. One transaction. Returns { ok: true } or { ok: false, code } where
// == code is "notFound", "draft", "cancelled" or "closed".
export async function cancelNcr(id, { reason, userId } = {}) {
    if (!validId(id)) return { ok: false, code: "notFound" };

    return transaction(async (run) => {
        // FOR UPDATE makes a second cancel (or a close) of the same NCR wait, then see it is Closed
        const old = (await run(`SELECT ncr.*, ${STAGE_SQL} AS ncrStage FROM ncr WHERE Id = $1 FOR UPDATE`, [Number(id)]))[0];
        if (!old) return { ok: false, code: "notFound" };
        if (old.ncrIsDraft) return { ok: false, code: "draft" };
        if (old.ncrStatus === "Closed") return { ok: false, code: old.ncrCancelReason != null ? "cancelled" : "closed" };

        const now = new Date().toISOString();
        await run(`UPDATE ncr SET ncrStatus = 'Closed', ncrCancelReason = $1, ncrUpdatedAt = $2, ncrUpdatedByUserId = $3
                   WHERE Id = $4`, [reason, now, userId, old.Id]);
        // "Cancelled: " plus the reason, shortened to fit hstAction; the full reason is on the NCR
        await appendHistory({
            ncrId: old.Id, userId, action: cancelledAction(reason),
            fromStage: old.ncrStage, fromStatus: old.ncrStatus, toStatus: "Closed",
        }, run);
        return { ok: true };
    });
}

// == Deletes a whole NCR with what hangs off it (engineering, purchasing and close-out rows, history, attachments). Only for drafts: the caller checks.
// == Returns the attachment rows that were removed, so the caller can delete their files.
export async function DeleteNcr(id, run = query) {
    const n = Number(id);
    const attachments = await run("DELETE FROM ncr_attachment WHERE attNCRId = $1 RETURNING attType, attLocation", [n]);
    await run("DELETE FROM ncr_engineering WHERE engNCRId = $1", [n]);
    await run("DELETE FROM ncr_purchasing WHERE purNCRId = $1", [n]);
    await run("DELETE FROM ncr_closeout WHERE cloNCRId = $1", [n]);
    await run("DELETE FROM ncr_history WHERE hstNCRId = $1", [n]);
    await run("DELETE FROM ncr WHERE Id = $1", [n]);
    return attachments;
}

// Sets who changed the NCR last. run comes from transaction().
export function touchNcr(run, ncrId, userId) {
    return run("UPDATE ncr SET ncrUpdatedAt = $1, ncrUpdatedByUserId = $2 WHERE Id = $3",
        [new Date().toISOString(), userId, Number(ncrId)]);
}

export async function getNcrNumber(run, ncrId) {
    const rows = await run("SELECT ncrNumber FROM ncr WHERE Id = $1", [ncrId]);
    return rows[0].ncrNumber;
}
