// NCR routes. Field names follow docs/data-model.md and shapes follow docs/api-contract.md.

import { ok, fail } from "../lib/respond.js";
import { del } from "@vercel/blob";
import { query, transaction } from "../db/index.js";
import { listNcrs, getNcrById, getNcrDetail, getNcrStage, getNcrEngineering, getNcrPurchasing, getNextNcrNumber, InsertNcr, UpdateNcr, SaveNcrEngineering, SaveNcrPurchasing, ClearNcrDraft, DeleteNcr, lockNcrForClose, closeNcr, cancelNcr, MAX_CLOSE_REASON } from "../db/ncr-repo.js";
import { appendHistory, ACTIONS } from "../lib/audit.js";
import { validateSection, maxLength, isDate, isRequired, isYes, LABELS } from "../lib/validation.js";
import { STAGES, STAGE_LABEL, STAGE_GROUPS, STATUSES, PROCESS_TYPES, DISPOSITIONS, PURCHASING_DECISIONS, SECTION_STAGE, DISPLAY_STATUSES, nextStage, displayStatus as workOutDisplayStatus } from "../lib/workflow.js";
import { insertNotificationForGroups } from "../db/notification-repo.js";
import { requireRoles, hasRole } from "../lib/access.js";
import { toCsv, csvDateTime, todayInOntario } from "../lib/csv.js";

// The sections of an NCR, in order (purchasing is section 3 of the paper form, at stage "Operations")
const SECTIONS = Object.keys(SECTION_STAGE);
// The cancel reason is kept whole on the NCR (ncrCancelReason VARCHAR(500))
const MIN_CANCEL_REASON = 10;
const MAX_CANCEL_REASON = 500;
const WHOLE_NUMBER = /^[1-9]\d*$/;
// Who may save and submit each section (Administrators can do any of them)
const SECTION_ROLES = {
  quality: ["Quality", "Administrator"],
  engineering: ["Engineering", "Administrator"],
  purchasing: ["Operations", "Procurement", "Administrator"],
};
// The sections that have their own table, and how a draft save of each is written in the history
// (that history row is what puts the NCR in the person's My drafts, GET /api/ncrs?draft=all)
const SECTION_TABLES = {
  engineering: { get: getNcrEngineering, save: SaveNcrEngineering, draftAction: ACTIONS.engineeringDraftSaved },
  purchasing: { get: getNcrPurchasing, save: SaveNcrPurchasing, draftAction: ACTIONS.purchasingDraftSaved },
};
// What a re-inspection failure writes on the closed NCR's history ("Closed: " + this, at most MAX_CLOSE_REASON)
const REINSPECTION_FAILED = "Re-inspection failed";
// Only the groups in SECTION_ROLES may touch that section. Returns true when the reply was already sent (denied).
async function deniedForSection(section, request, reply) {
  const roles = SECTION_ROLES[section];
  if (!roles) return false;
  await requireRoles(...roles)(request, reply);
  return reply.sent;
}

// True when a row with this Id is in the table (extra is more SQL, e.g. "AND usrActive = 1")
async function rowExists(table, id, extra = "") {
  const numericId = Number(id);
  // A non-number (or one too big for INTEGER) cannot be a real Id, and Postgres would refuse the query
  if (!Number.isInteger(numericId) || Math.abs(numericId) > 2147483647) return false;
  const rows = await query(`SELECT 1 FROM ${table} WHERE Id = $1 ${extra}`, [numericId]);
  return rows.length > 0;
}

// Keep in step with js/utils/validation.js (the browser copy of these checks, minus the
// database ones) and server/lib/validation.js.
// Every quality check from docs/api-contract.md. data is what gets checked (saved values plus
// what was sent); sent is only what the browser sent, because saved bits come back as 1/0.
async function qualityErrors(data, sent = data) {
  const errors = validateSection("quality", data);
  // Extra checks the database would otherwise refuse with a 500 (see docs/api-contract.md)
  for (const field of ["ncrPOProductionNo", "ncrSalesOrderNo"]) {
    if (!errors[field] && !maxLength(data[field], 30)) errors[field] = "Must be 30 characters or fewer";
  }
  for (const field of ["ncrItemMarked", "ncrEngineeringRequired"]) {
    if (!errors[field] && sent[field] != null && typeof sent[field] !== "boolean") errors[field] = "Must be true or false";
  }
  if (!errors.ncrProcessType && !PROCESS_TYPES.includes(data.ncrProcessType)) {
    errors.ncrProcessType = `Identify Process Applicable must be one of: ${PROCESS_TYPES.join(", ")}`;
  }
  if (data.ncrProcessType === "Supplier or Rec-Insp") {
    if (data.ncrSupplierId == null) errors.ncrSupplierId = "Supplier Name is required";
    else if (!(await rowExists("supplier", data.ncrSupplierId))) errors.ncrSupplierId = "Supplier does not exist";
  } else if (data.ncrProcessType === "WIP (Production Order)" && data.ncrSupplierId != null) {
    errors.ncrSupplierId = "Supplier must be empty for WIP (Production Order)";
  }
  if (!errors.ncrProductId && !(await rowExists("product", data.ncrProductId))) errors.ncrProductId = "Product does not exist";
  if (!errors.ncrQualityUserId && !(await rowExists("app_user", data.ncrQualityUserId, "AND usrActive = 1"))) {
    errors.ncrQualityUserId = "Quality Representative must be a real, active user";
  }
  if (!errors.ncrQualityDate && !isDate(String(data.ncrQualityDate))) errors.ncrQualityDate = "Date must be like 2026-01-31";
  return errors;
}

// Every engineering check from docs/api-contract.md (data and sent work as in qualityErrors)
async function engineeringErrors(data, sent = data) {
  const errors = validateSection("engineering", data);
  if (!errors.engDisposition && !DISPOSITIONS.includes(data.engDisposition)) {
    errors.engDisposition = `Disposition must be one of: ${DISPOSITIONS.join(", ")}`;
  }
  if ((data.engDisposition === "Repair" || data.engDisposition === "Rework") && !String(data.engDispositionSteps ?? "").trim()) {
    errors.engDispositionSteps = "Disposition steps are required for Repair or Rework";
  }
  for (const field of ["engCustomerNotify", "engDrawingUpdate"]) {
    if (sent[field] != null && typeof sent[field] !== "boolean") errors[field] = "Must be true or false";
  }
  if (!errors.engDrawingUpdate && Number(data.engDrawingUpdate) && !String(data.engUpdatedRev ?? "").trim()) {
    errors.engUpdatedRev = "Updated Rev. is required when the drawing is updated";
  }
  for (const field of ["engOriginalRev", "engUpdatedRev"]) {
    if (!errors[field] && !maxLength(data[field], 20)) errors[field] = "Must be 20 characters or fewer";
  }
  if (!errors.engEngineerUserId && !(await rowExists("app_user", data.engEngineerUserId, "AND usrActive = 1"))) {
    errors.engEngineerUserId = "Engineer must be a real, active user";
  }
  if (!errors.engDate && !isDate(String(data.engDate))) errors.engDate = "Date must be like 2026-01-31";
  if (data.engRevisionDate != null && !isDate(String(data.engRevisionDate))) errors.engRevisionDate = "Date must be like 2026-01-31";
  return errors;
}

// Every purchasing check from docs/api-contract.md (data and sent work as in qualityErrors). The rules that need no
// database are in validateSection (server/lib/validation.js); ncr says whether it is a WIP NCR (no supplier).
const PURCHASING_BITS = ["purCARRaised", "purFollowUpRequired", "purReturnRequested", "purDisposeOnSite",
  "purSapReturnDone", "purCreditExpected", "purBillSupplier", "purReinspectAcceptable"];

async function purchasingErrors(data, sent, ncr) {
  const errors = validateSection("purchasing", data, { isWip: ncr.ncrProcessType === "WIP (Production Order)" });
  if (!errors.purDecision && !PURCHASING_DECISIONS.includes(data.purDecision)) {
    errors.purDecision = `${LABELS.purDecision} must be one of: ${PURCHASING_DECISIONS.join(", ")}`;
  }
  for (const field of PURCHASING_BITS) {
    if (sent[field] != null && typeof sent[field] !== "boolean") errors[field] = "Must be true or false";
  }
  for (const field of ["purManagerUserId", "purInspectorUserId"]) {
    if (!errors[field] && isRequired(data[field]) && !(await rowExists("app_user", data[field], "AND usrActive = 1"))) {
      errors[field] = `${LABELS[field]} must be a real, active user`;
    }
  }
  return errors;
}

// The check for one section: merged is its saved values plus what was sent, sent is only what was sent.
function sectionErrors(section, merged, sent, ncr) {
  if (section === "quality") return qualityErrors(merged, sent);
  if (section === "engineering") return engineeringErrors(merged, sent);
  return purchasingErrors(merged, sent, ncr);
}

// The section's saved values: the NCR row itself for quality, otherwise the section's own row ({} when not started)
async function savedSection(section, ncr) {
  if (section === "quality") return ncr;
  return (await SECTION_TABLES[section].get(ncr.Id)) ?? {};
}

// The bit columns are stored as 1/0 (SMALLINT), so true/false is converted
function toBits(body) {
  return Object.fromEntries(Object.entries(body)
    .map(([key, value]) => [key, typeof value === "boolean" ? Number(value) : value]));
}

// A draft keeps only the fields that have a value
function withoutBlanks(body) {
  return Object.fromEntries(Object.entries(body)
    .filter(([, value]) => value != null && String(value).trim() !== ""));
}

// Saves the fields of one section. run comes from transaction().
async function saveSectionFields(id, section, body, userId, run) {
  if (section === "quality") {
    // The server owns these, so they are never taken from the browser
    const { ncrNumber, ncrStatus, ncrIsoDocumentId, ncrIsDraft, ...fields } = body;
    await UpdateNcr(id, fields, userId, run);
  } else {
    await SECTION_TABLES[section].save(id, body, run);
    await run("UPDATE ncr SET ncrUpdatedAt = $1, ncrUpdatedByUserId = $2 WHERE Id = $3",
      [new Date().toISOString(), userId, Number(id)]);
  }
}

// A new draft is checked only on the fields that were filled in (nothing is required), because
// the database refuses a value it cannot store. Returns { field: message }.
async function draftErrors(sent) {
  let errors = await qualityErrors(sent, sent);
  // Only what was filled in is checked
  errors = Object.fromEntries(Object.entries(errors).filter(([field]) => field in sent));
  // Defective vs Received can only be compared when both are there
  if (!("ncrQuantityReceived" in sent) && /^Quantity Defective cannot/.test(errors.ncrQuantityDefective ?? "")) {
    delete errors.ncrQuantityDefective;
  }
  // qualityErrors only looks the supplier up for Supplier or Rec-Insp, but a draft can have one with no type yet
  if ("ncrSupplierId" in sent && !errors.ncrSupplierId && !(await rowExists("supplier", sent.ncrSupplierId))) {
    errors.ncrSupplierId = "Supplier does not exist";
  }
  return errors;
}

// Number, or null when nothing was filled in
const numberOrNull = (value) => (value == null ? null : Number(value));

// The notice a submit makes (docs/api-contract.md -> When notices are made), or null for none.
// Quality goes to Engineering, or to Purchasing when Engineering is not required;
// Engineering goes to Purchasing and names the disposition. It goes to every group of the next stage.
// Purchasing closes the NCR, so its notice is made by the submit itself (closedNotice).
function noticeFor(section, ncr, merged, toStage) {
  if (!toStage || section === "purchasing") return null;
  const detail = section === "engineering" ? ` (Engineering: ${merged.engDisposition})` : "";
  return {
    groups: STAGE_GROUPS[toStage], type: "Section ready",
    message: `NCR ${ncr.ncrNumber} is ready for ${STAGE_LABEL[toStage]}${detail}`,
  };
}

// The notice to Quality when Purchasing closes the NCR: closed, or closed and replaced by a new NCR Quality must finish
function closedNotice(ncr, replacementNumber) {
  return {
    groups: STAGE_GROUPS.Quality, type: "Closed",
    message: replacementNumber
      ? `NCR ${ncr.ncrNumber} failed re-inspection. Start NCR ${replacementNumber}`
      : `NCR ${ncr.ncrNumber} was closed by ${STAGE_LABEL.Operations}`,
  };
}

// Saves a notice for each of its groups. run comes from transaction().
function saveNotice(notice, ncrId, userId, run) {
  return insertNotificationForGroups(notice.groups, {
    notNCRId: Number(ncrId), notType: notice.type, notMessage: notice.message, notCreatedByUserId: userId,
  }, run);
}

// Thrown inside a transaction to undo it and answer 400 with this message
class Refused extends Error {}

function notFound(reply, id) {
  return reply.code(404).send(fail({ _form: `NCR ${id} was not found` }));
}

function sectionNotFound(reply, section) {
  return reply.code(404).send(fail({ _form: `Section ${section} does not exist` }));
}

// ?draft=mine: the user's unsubmitted NCRs. ?draft=engineering / ?draft=purchasing: submitted NCRs at that
// stage whose section the user saved as a draft. ?draft=all: all of them (the dashboard's My drafts).
const DRAFT_FILTERS = ["mine", ...Object.keys(SECTION_TABLES), "all"];

// The filters of GET /api/ncrs (also used by GET /api/ncrs/export, so both give the same rows).
// Returns { errors } when a filter is wrong, otherwise { filters } ready for listNcrs.
function readListFilters(query, user) {
  const { status, stage, processType, supplierId, search, from, to, limit, draft, displayStatus } = query;

  const errors = {};
  if (status && !STATUSES.includes(status)) errors.status = "status must be Active or Closed";
  // One stage, or several separated by commas (?stage=Engineering,Operations)
  const stages = stage ? stage.split(",").map((name) => name.trim()) : undefined;
  if (stages && !stages.every((name) => STAGES.includes(name))) errors.stage = `stage must be one or more of: ${STAGES.join(", ")}`;
  if (processType && !PROCESS_TYPES.includes(processType)) errors.processType = `processType must be one of: ${PROCESS_TYPES.join(", ")}`;
  if (supplierId && !WHOLE_NUMBER.test(supplierId)) errors.supplierId = "supplierId must be a whole number above 0";
  if (from && !isDate(from)) errors.from = "from must be a date like 2026-01-31";
  if (to && !isDate(to)) errors.to = "to must be a date like 2026-12-31";
  if (displayStatus && !DISPLAY_STATUSES.includes(displayStatus)) errors.displayStatus = `displayStatus must be one of: ${DISPLAY_STATUSES.join(", ")}`;
  if (draft && !DRAFT_FILTERS.includes(draft)) errors.draft = `draft must be one of: ${DRAFT_FILTERS.join(", ")}`;
  if (limit && !WHOLE_NUMBER.test(limit)) errors.limit = "limit must be a whole number above 0";
  if (Object.keys(errors).length) return { errors };

  return {
    filters: {
      status, stages, processType, supplierId, search, from, to, limit, displayStatus,
      // Drafts are only ever the current user's, so asking for Draft means ?draft=mine
      draft: displayStatus === "Draft" ? "mine" : draft, userId: user?.Id,
    },
  };
}

// Columns of the exported NCR log, in order: [heading, value for one list summary]
const EXPORT_COLUMNS = [
  ["NCR no.", (ncr) => ncr.ncrNumber],
  ["Supplier", (ncr) => ncr.supplier?.supName ?? "Not applicable (WIP)"],
  ["Item", (ncr) => ncr.product ? `${ncr.product.prodSAPNumber} - ${ncr.product.prodDescription}` : ""],
  ["Defect", (ncr) => ncr.ncrDefectDescription],
  ["Status", (ncr) => ncr.displayStatus],
  ["Created", (ncr) => csvDateTime(ncr.ncrCreatedAt)],
  ["Last updated", (ncr) => csvDateTime(ncr.ncrUpdatedAt)],
  ["Link", (ncr, siteUrl) => `${siteUrl}/pages/ncr-details.html?id=${ncr.Id}`],
];

export default async function ncrRoutes(app) {
  app.get("/api/ncrs", async (request, reply) => {
    const { errors, filters } = readListFilters(request.query, request.currentUser);
    if (errors) return reply.code(400).send(fail(errors));
    return ok(await listNcrs(filters));
  });

  // The filtered NCR log as a .csv file Excel opens (#442 B22). Same filters and rows as GET /api/ncrs.
  // Fastify matches this fixed path before /api/ncrs/:id, so "export" is never read as an id.
  app.get("/api/ncrs/export", async (request, reply) => {
    const { errors, filters } = readListFilters(request.query, request.currentUser);
    if (errors) return reply.code(400).send(fail(errors));

    const rows = await listNcrs(filters);
    // Full links so they work from inside Excel. Vercel's proxy says the real protocol in x-forwarded-proto.
    const protocol = String(request.headers["x-forwarded-proto"] ?? request.protocol).split(",")[0].trim();
    const siteUrl = `${protocol}://${request.host}`;
    const csv = toCsv(
      EXPORT_COLUMNS.map(([heading]) => heading),
      rows.map((ncr) => EXPORT_COLUMNS.map(([, value]) => value(ncr, siteUrl))),
    );

    return reply
      .header("Content-Type", "text/csv; charset=utf-8")
      .header("Content-Disposition", `attachment; filename="ncr-log-${todayInOntario()}.csv"`)
      .header("Cache-Control", "no-store")
      .send(csv);
  });

  app.get("/api/ncrs/:id", async (request, reply) => {
    const ncr = await getNcrDetail(request.params.id);
    if (!ncr) return notFound(reply, request.params.id);
    return ok(ncr);
  });

  app.post("/api/ncrs", async (request, reply) => {
    // Creating an NCR is filling in the Quality section
    if (await deniedForSection("quality", request, reply)) return;
    const body = request.body ?? {};
    if (body.draft != null && typeof body.draft !== "boolean") {
      return reply.code(400).send(fail({ draft: "Must be true or false" }));
    }
    const isDraft = body.draft === true;

    // A draft keeps only the fields that have a value, and only those are checked
    const sent = isDraft ? withoutBlanks(body) : body;
    const errors = isDraft ? await draftErrors(sent) : await qualityErrors(body);
    if (Object.keys(errors).length) return reply.code(400).send(fail(errors));

    const engineeringRequired = sent.ncrEngineeringRequired ?? true;
    const now = new Date().toISOString();

    // Number, insert and history in one transaction so two requests can never get the same number
    const newId = await transaction(async (run) => {
      // Only one request at a time can pick a number (the lock is released when the transaction ends)
      await run("SELECT pg_advisory_xact_lock(451)");
      const newId = await InsertNcr({
        ncrNumber: await getNextNcrNumber(run),
        ncrIsoDocumentId: 1,
        ncrProcessType: sent.ncrProcessType ?? null,
        ncrSupplierId: numberOrNull(sent.ncrSupplierId),
        ncrProductId: numberOrNull(sent.ncrProductId),
        ncrPOProductionNo: sent.ncrPOProductionNo ?? null,
        ncrSalesOrderNo: sent.ncrSalesOrderNo ?? null,
        ncrQuantityReceived: numberOrNull(sent.ncrQuantityReceived),
        ncrQuantityDefective: numberOrNull(sent.ncrQuantityDefective),
        ncrDefectDescription: sent.ncrDefectDescription ?? null,
        ncrItemMarked: sent.ncrItemMarked == null ? null : (sent.ncrItemMarked ? 1 : 0),
        ncrEngineeringRequired: engineeringRequired ? 1 : 0,
        ncrQualityUserId: numberOrNull(sent.ncrQualityUserId),
        ncrQualityDate: sent.ncrQualityDate ?? null,
        ncrStatus: "Active",
        ncrIsDraft: isDraft ? 1 : 0,
        ncrCreatedAt: now,
        ncrCreatedByUserId: request.currentUser.Id,
        ncrUpdatedAt: now,
        ncrUpdatedByUserId: request.currentUser.Id,
      }, run);
      await appendHistory({
        ncrId: newId,
        userId: request.currentUser.Id,
        // A draft stays at Quality until Quality is submitted
        action: isDraft ? ACTIONS.draftSaved : ACTIONS.created,
        toStage: isDraft ? "Quality" : engineeringRequired ? "Engineering" : "Operations",
        toStatus: "Active",
      }, run);
      return newId;
    }
    );

    // Same shape as GET /api/ncrs/:id (docs/api-contract.md)
    return reply.code(201).send(ok(await getNcrDetail(newId)));
  });

  // Close: Active NCRs only. replace: true also opens a new NCR copied from this one (docs/api-contract.md)
  app.post("/api/ncrs/:id/close", async (request, reply) => {
    const { id } = request.params;
    const { replace, reason } = request.body ?? {};

    const errors = {};
    if (replace != null && typeof replace !== "boolean") errors.replace = "Must be true or false";
    if (reason != null && typeof reason !== "string") errors.reason = "Must be text";
    // The history action is "Closed: " plus the reason and the column holds 50 characters
    else if (reason && reason.trim().length > MAX_CLOSE_REASON) errors.reason = `Must be ${MAX_CLOSE_REASON} characters or fewer`;
    if (Object.keys(errors).length) return reply.code(400).send(fail(errors));

    const result = await closeNcr(id, { replace: replace === true, reason: reason?.trim(), userId: request.currentUser.Id });
    if (!result.ok) {
      if (result.code === "notFound") return notFound(reply, id);
      const message = {
        draft: "A draft cannot be closed, delete it instead",
        cancelled: "This NCR is Cancelled, so it cannot be closed",
        closed: "This NCR is already Closed",
      }[result.code];
      return reply.code(400).send(fail({ _form: message }));
    }

    // The close is already committed. If these reads fail, still answer ok (the client retrying would only
    // be told "already Closed"), with the replacement's id so the page can still open it.
    const read = (nid) => getNcrDetail(nid).catch((err) => { request.log.error(err); return null; });
    return ok({
      closed: await read(id),
      replacement: result.replacementId
        ? (await read(result.replacementId)) ?? { Id: result.replacementId }
        : null,
    });
  });

  // Cancel: Administrators only, Active NCRs only, with a required reason (docs/api-contract.md, #478 B23)
  app.post("/api/ncrs/:id/cancel", async (request, reply) => {
    if (!hasRole(request.currentUser, ["Administrator"])) {
      return reply.code(403).send(fail({ _form: "Only an administrator can cancel an NCR" }));
    }

    const { id } = request.params;
    const { reason } = request.body ?? {};
    const trimmed = typeof reason === "string" ? reason.trim() : "";
    const errors = {};
    if (reason != null && typeof reason !== "string") errors.reason = "Must be text";
    else if (!trimmed) errors.reason = "Enter the reason for cancelling";
    else if (trimmed.length < MIN_CANCEL_REASON) errors.reason = `Must be at least ${MIN_CANCEL_REASON} characters`;
    else if (trimmed.length > MAX_CANCEL_REASON) errors.reason = `Must be ${MAX_CANCEL_REASON} characters or fewer`;
    if (Object.keys(errors).length) return reply.code(400).send(fail(errors));

    const result = await cancelNcr(id, { reason: trimmed, userId: request.currentUser.Id });
    if (!result.ok) {
      if (result.code === "notFound") return notFound(reply, id);
      const message = {
        draft: "A draft cannot be cancelled, delete it instead",
        cancelled: "This NCR is already Cancelled",
        closed: "This NCR is Closed, so it cannot be cancelled",
      }[result.code];
      return reply.code(400).send(fail({ _form: message }));
    }

    return ok(await getNcrDetail(id));
  });

  // Delete: only the creator can delete, and only while the NCR is still a draft
  app.delete("/api/ncrs/:id", async (request, reply) => {
    const { id } = request.params;
    const ncr = await getNcrById(id);
    if (!ncr) return notFound(reply, id);
    if (!ncr.ncrIsDraft) {
      return reply.code(400).send(fail({ _form: "Only a draft can be deleted" }));
    }
    if (ncr.ncrCreatedByUserId !== request.currentUser.Id) {
      return reply.code(403).send(fail({ _form: "Only the person who created this draft can delete it" }));
    }

    const attachments = await transaction((run) => DeleteNcr(ncr.Id, run));

    // The rows are gone, so the files are too. If Blob fails, a file is only left unused (logged).
    for (const attachment of attachments) {
      if (attachment.attType !== "Video Link") await del(attachment.attLocation).catch((error) => request.log.error(error));
    }

    return ok({ Id: ncr.Id, ncrNumber: ncr.ncrNumber });
  });

  // Save: Quality is checked like creating (it is how editing works) and Engineering like submitting;
  // ?draft=true checks only the fields that were filled in. The stage never moves.
  app.patch("/api/ncrs/:id/sections/:section", async (request, reply) => {
    const { id, section } = request.params;

    if (!SECTIONS.includes(section)) return sectionNotFound(reply, section);
    if (await deniedForSection(section, request, reply)) return;

    const ncr = await getNcrById(id);
    if (!ncr) return notFound(reply, id);
    if (ncr.ncrStatus === "Closed") {
      return reply.code(400).send(fail({ _form: `This NCR is ${workOutDisplayStatus(ncr)}, so it cannot be changed` }));
    }
    // Purchasing starts only once Quality and Engineering are complete (the NCR is at its stage)
    if (section === "purchasing" && (await getNcrStage(id)) !== SECTION_STAGE.purchasing) {
      return reply.code(400).send(fail({ _form: `This NCR is not ready for ${STAGE_LABEL.Operations} yet` }));
    }

    // ?draft=true saves a half-finished section: blank fields are left as they were
    // (the table has NOT NULL columns) and only the values that were filled in are checked
    const isDraft = request.query.draft === "true";
    const sent = isDraft ? withoutBlanks(request.body ?? {}) : (request.body ?? {});
    // A blank supplier is dropped from a draft, so switching to WIP has to clear the
    // saved one itself or the database refuses the row (WIP must have no supplier)
    if (isDraft && section === "quality" && sent.ncrProcessType === "WIP (Production Order)") sent.ncrSupplierId = null;

    if (section === "quality") {
      // The check runs on the saved values combined with what was sent, as in submit
      const merged = { ...ncr, ...sent };
      let errors = await qualityErrors(merged, sent);
      if (isDraft) {
        // Only what was filled in is checked, plus the supplier when the type changed
        // (Supplier or Rec-Insp needs one, and the database refuses the row without it)
        const checked = (field) => field in sent || (field === "ncrSupplierId" && "ncrProcessType" in sent);
        errors = Object.fromEntries(Object.entries(errors).filter(([field]) => checked(field)));
      }
      if (Object.keys(errors).length) return reply.code(400).send(fail(errors));
    } else {
      // Engineering and Purchasing: saved values combined with what was sent, as in submit. A draft checks only what was filled in.
      const merged = { ...(await savedSection(section, ncr)), ...sent };
      let errors = await sectionErrors(section, merged, sent, ncr);
      if (isDraft) errors = Object.fromEntries(Object.entries(errors).filter(([field]) => field in sent));
      if (Object.keys(errors).length) return reply.code(400).send(fail(errors));
    }

    // An empty draft has nothing to save
    if (isDraft && !Object.keys(sent).length) return ok(ncr);

    const body = toBits(sent);

    await transaction(async (run) => {
      await saveSectionFields(id, section, body, request.currentUser.Id, run);
      // While the NCR is still a draft, saving again adds no history row (only "Draft saved" at the first save)
      if (!ncr.ncrIsDraft) {
        // An Engineering or Purchasing draft gets its own action, so My drafts can find it (GET /api/ncrs?draft=all)
        const action = isDraft && SECTION_TABLES[section] ? SECTION_TABLES[section].draftAction : ACTIONS.updated;
        await appendHistory({ ncrId: Number(id), userId: request.currentUser.Id, action }, run);
      }
    });

    return ok(await getNcrById(id));
  });

  // Submit: every required field is checked, and only a clean section is saved and moved on
  app.post("/api/ncrs/:id/sections/:section/submit", async (request, reply) => {
    const { id, section } = request.params;
    if (!SECTIONS.includes(section)) return sectionNotFound(reply, section);
    if (await deniedForSection(section, request, reply)) return;

    const ncr = await getNcrById(id);
    if (!ncr) return notFound(reply, id);

    const fromStage = await getNcrStage(id);
    if (ncr.ncrStatus === "Closed") {
      return reply.code(400).send(fail({ _form: `This NCR is ${workOutDisplayStatus(ncr)}, so it cannot be submitted` }));
    }
    if (fromStage !== SECTION_STAGE[section]) {
      return reply.code(400).send(fail({ _form: `This NCR is with ${STAGE_LABEL[fromStage] ?? fromStage}, so the ${section} section cannot be submitted` }));
    }
    if (section === "engineering" && !ncr.ncrEngineeringRequired) {
      return reply.code(400).send(fail({ _form: "This NCR does not need engineering, so the engineering section cannot be submitted" }));
    }

    // The check runs on the saved values combined with what was sent
    const sent = request.body ?? {};
    const merged = { ...(await savedSection(section, ncr)), ...sent };
    const errors = await sectionErrors(section, merged, sent, ncr);
    if (Object.keys(errors).length) return reply.code(400).send(fail(errors));

    // Purchasing is the last stage: completing it closes the NCR, and a failed re-inspection also opens a new one
    const closes = section === "purchasing";
    const replace = closes && !isYes(merged.purReinspectAcceptable);
    const toStage = nextStage(fromStage, merged);
    const userId = request.currentUser.Id;

    // Save, history, close and notice in one transaction: the history row is what moves the stage,
    // so the NCR can never move on (or close) without its data being saved too
    let replacementId = null;
    try {
      await transaction(async (run) => {
        if (closes) {
          // Locked first (the same order as every close), then checked again: someone may have closed it meanwhile
          const locked = await lockNcrForClose(id, { newNumber: replace }, run);
          if (locked.ncrStatus === "Closed") throw new Refused(`This NCR is ${workOutDisplayStatus(locked)}, so it cannot be submitted`);
        }
        await saveSectionFields(id, section, toBits(sent), userId, run);
        // Submitting Quality makes a draft a real NCR
        if (section === "quality") await ClearNcrDraft(id, run);
        await appendHistory({ ncrId: Number(id), userId, action: ACTIONS.sectionCompleted, fromStage, toStage }, run);

        let notice = noticeFor(section, ncr, merged, toStage);
        if (closes) {
          const closed = await closeNcr(id, { replace, reason: replace ? REINSPECTION_FAILED : undefined, userId, run });
          if (!closed.ok) throw new Refused("This NCR cannot be closed");
          replacementId = closed.replacementId;
          const replacementNumber = replacementId
            ? (await run("SELECT ncrNumber FROM ncr WHERE Id = $1", [replacementId]))[0].ncrNumber
            : null;
          notice = closedNotice(ncr, replacementNumber);
        }
        // The notice is saved with the history row, so both happen or neither does
        if (notice) await saveNotice(notice, id, userId, run);
      });
    } catch (error) {
      if (error instanceof Refused) return reply.code(400).send(fail({ _form: error.message }));
      throw error;
    }

    const result = { ...(await getNcrById(id)), ncrStage: await getNcrStage(id) };
    if (closes) {
      const replacement = replacementId ? await getNcrById(replacementId) : null;
      result.replacement = replacement ? { Id: replacement.Id, ncrNumber: replacement.ncrNumber } : null;
    }
    return ok(result);
  });
}
