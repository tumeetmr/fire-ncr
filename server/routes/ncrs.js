// TODO: replace the rest of this file with real database reads/writes in B4.
// GET /api/ncrs already reads the database. The fake NCRs below use the exact
// field names from docs/data-model.md and the shapes from docs/api-contract.md,
// so the pages can be built against them now.

import { ok, fail } from "../lib/respond.js";
import { db } from "../db/index.js";
import { listNcrs, getNcrById, getNextNcrNumber, InsertNcr, UpdateNcr, SaveNcrEngineering } from "../db/ncr-repo.js";
import { appendHistory, ACTIONS } from "../lib/audit.js";
import { validateSection, maxLength } from "../lib/validation.js";

const SECTIONS = ["quality", "engineering", "operations", "procurement", "closure"];
const STATUSES = ["Active", "Closed"];
const STAGES = ["Quality", "Engineering", "Operations", "Procurement", "Quality Close-out"];
const PROCESS_TYPES = ["Supplier or Rec-Insp", "WIP (Production Order)"];
const WHOLE_NUMBER = /^[1-9]\d*$/;

// TODO: placeholder until login exists — every history row is logged as Sam Lee (Quality)
const CURRENT_USER_ID = 1;

// A real calendar date in YYYY-MM-DD form (so 2026-02-30 is refused)
function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(text);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

const isoDocument = {
  isoDocumentNo: "OPS-00011",
  isoTitle: "Non-Conformance Report",
  isoAuthor: "L. Nicholls",
  isoDocumentDate: "2013-08-12",
  isoApprovedBy: "L. Pentland, Operations Manager",
  isoRevisionNo: "013",
  isoRevisionDate: "2020-07-14",
};

const sam = { Id: 2, usrFirstName: "Sam", usrLastName: "Lee" };
const priya = { Id: 5, usrFirstName: "Priya", usrLastName: "Shah" };

// TODO: fake data — remove in B4
const fakeNcrs = [
  // Active, supplier NCR, waiting on Engineering (engineering half filled in)
  {
    Id: 12,
    ncrNumber: "2026-012",
    ncrStatus: "Active",
    ncrStage: "Engineering",
    ncrProcessType: "Supplier or Rec-Insp",
    ncrSupplierId: 3,
    supplier: { Id: 3, supName: "Acme Steel" },
    ncrProductId: 7,
    product: { Id: 7, prodSAPNumber: "004512", prodDescription: "Vibrating screen side plate" },
    ncrPOProductionNo: "PO-44821",
    ncrSalesOrderNo: "SO-10233",
    ncrQuantityReceived: 40,
    ncrQuantityDefective: 4,
    ncrDefectDescription: "Holes drilled 3 mm off centre on four plates.",
    ncrItemMarked: true,
    ncrEngineeringRequired: true,
    ncrQualityUserId: 2,
    qualityUser: sam,
    ncrQualityDate: "2026-09-28",
    ncrArchivedDate: null,
    ncrCreatedAt: "2026-09-28T15:12:00Z",
    ncrCreatedByUserId: 2,
    ncrUpdatedAt: "2026-09-29T09:40:00Z",
    ncrUpdatedByUserId: 5,
    isoDocument,
    engineering: {
      Id: 4,
      engNCRId: 12,
      engDisposition: "Rework",
      engDispositionSteps: null,
      engCustomerNotify: false,
      engDrawingUpdate: null,
      engOriginalRev: "B",
      engUpdatedRev: null,
      engRevisionDate: null,
      engEngineerUserId: 5,
      engineerUser: priya,
      engDate: null,
    },
    history: [
      { Id: 30, hstUserId: 2, user: sam, hstAction: "Created", hstFromStage: null, hstToStage: "Quality", hstFromStatus: null, hstToStatus: "Active", hstTimestamp: "2026-09-28T15:12:00Z" },
      { Id: 31, hstUserId: 2, user: sam, hstAction: "Section completed", hstFromStage: "Quality", hstToStage: "Engineering", hstFromStatus: null, hstToStatus: null, hstTimestamp: "2026-09-28T15:12:00Z" },
      { Id: 32, hstUserId: 5, user: priya, hstAction: "Updated", hstFromStage: null, hstToStage: null, hstFromStatus: null, hstToStatus: null, hstTimestamp: "2026-09-29T09:40:00Z" },
    ],
  },
  // Active, WIP NCR — no supplier, engineering not started yet
  {
    Id: 13,
    ncrNumber: "2026-013",
    ncrStatus: "Active",
    ncrStage: "Engineering",
    ncrProcessType: "WIP (Production Order)",
    ncrSupplierId: null,
    supplier: null,
    ncrProductId: 8,
    product: { Id: 8, prodSAPNumber: "007730", prodDescription: "Feeder hopper liner" },
    ncrPOProductionNo: "PRD-00917",
    ncrSalesOrderNo: "SO-10251",
    ncrQuantityReceived: 12,
    ncrQuantityDefective: 1,
    ncrDefectDescription: "Weld crack found on one liner during in-house fit-up.",
    ncrItemMarked: true,
    ncrEngineeringRequired: true,
    ncrQualityUserId: 2,
    qualityUser: sam,
    ncrQualityDate: "2026-09-30",
    ncrArchivedDate: null,
    ncrCreatedAt: "2026-09-30T13:05:00Z",
    ncrCreatedByUserId: 2,
    ncrUpdatedAt: "2026-09-30T13:05:00Z",
    ncrUpdatedByUserId: 2,
    isoDocument,
    engineering: null,
    history: [
      { Id: 40, hstUserId: 2, user: sam, hstAction: "Created", hstFromStage: null, hstToStage: "Quality", hstFromStatus: null, hstToStatus: "Active", hstTimestamp: "2026-09-30T13:05:00Z" },
      { Id: 41, hstUserId: 2, user: sam, hstAction: "Section completed", hstFromStage: "Quality", hstToStage: "Engineering", hstFromStatus: null, hstToStatus: null, hstTimestamp: "2026-09-30T13:05:00Z" },
    ],
  },
  // Closed supplier NCR, engineering finished
  {
    Id: 9,
    ncrNumber: "2026-009",
    ncrStatus: "Closed",
    ncrStage: "Quality Close-out",
    ncrProcessType: "Supplier or Rec-Insp",
    ncrSupplierId: 1,
    supplier: { Id: 1, supName: "Northern Castings" },
    ncrProductId: 7,
    product: { Id: 7, prodSAPNumber: "004512", prodDescription: "Vibrating screen side plate" },
    ncrPOProductionNo: "PO-44102",
    ncrSalesOrderNo: "SO-10108",
    ncrQuantityReceived: 20,
    ncrQuantityDefective: 2,
    ncrDefectDescription: "Surface porosity on two castings.",
    ncrItemMarked: true,
    ncrEngineeringRequired: true,
    ncrQualityUserId: 2,
    qualityUser: sam,
    ncrQualityDate: "2026-09-02",
    ncrArchivedDate: null,
    ncrCreatedAt: "2026-09-02T10:20:00Z",
    ncrCreatedByUserId: 2,
    ncrUpdatedAt: "2026-09-18T16:45:00Z",
    ncrUpdatedByUserId: 2,
    isoDocument,
    engineering: {
      Id: 2,
      engNCRId: 9,
      engDisposition: "Use As Is",
      engDispositionSteps: null,
      engCustomerNotify: false,
      engDrawingUpdate: false,
      engOriginalRev: "C",
      engUpdatedRev: null,
      engRevisionDate: null,
      engEngineerUserId: 5,
      engineerUser: priya,
      engDate: "2026-09-04",
    },
    history: [
      { Id: 20, hstUserId: 2, user: sam, hstAction: "Created", hstFromStage: null, hstToStage: "Quality", hstFromStatus: null, hstToStatus: "Active", hstTimestamp: "2026-09-02T10:20:00Z" },
      { Id: 21, hstUserId: 2, user: sam, hstAction: "Section completed", hstFromStage: "Quality", hstToStage: "Engineering", hstFromStatus: null, hstToStatus: null, hstTimestamp: "2026-09-02T10:20:00Z" },
      { Id: 22, hstUserId: 5, user: priya, hstAction: "Section completed", hstFromStage: "Engineering", hstToStage: "Operations", hstFromStatus: null, hstToStatus: null, hstTimestamp: "2026-09-04T11:00:00Z" },
      { Id: 23, hstUserId: 2, user: sam, hstAction: "Closed", hstFromStage: "Operations", hstToStage: "Quality Close-out", hstFromStatus: "Active", hstToStatus: "Closed", hstTimestamp: "2026-09-18T16:45:00Z" },
    ],
  },
];

function findNcr(id) {
  return fakeNcrs.find((ncr) => ncr.Id === Number(id));
}

// True when a row with this Id is in the table (extra is more SQL, e.g. "AND usrActive = 1")
function rowExists(table, id, extra = "") {
  return Boolean(db.prepare(`SELECT 1 FROM ${table} WHERE Id = ? ${extra}`).get(Number(id)));
}

function notFound(reply, id) {
  return reply.code(404).send(fail({ _form: `NCR ${id} was not found` }));
}

function sectionNotFound(reply, section) {
  return reply.code(404).send(fail({ _form: `Section ${section} does not exist` }));
}

export default async function ncrRoutes(app) {
  app.get("/api/ncrs", async (request, reply) => {
    const { status, stage, processType, supplierId, search, from, to, limit } = request.query;

    const errors = {};
    if (status && !STATUSES.includes(status)) errors.status = "status must be Active or Closed";
    if (stage && !STAGES.includes(stage)) errors.stage = `stage must be one of: ${STAGES.join(", ")}`;
    if (processType && !PROCESS_TYPES.includes(processType)) errors.processType = `processType must be one of: ${PROCESS_TYPES.join(", ")}`;
    if (supplierId && !WHOLE_NUMBER.test(supplierId)) errors.supplierId = "supplierId must be a whole number above 0";
    if (from && !isDate(from)) errors.from = "from must be a date like 2026-01-31";
    if (to && !isDate(to)) errors.to = "to must be a date like 2026-12-31";
    if (limit && !WHOLE_NUMBER.test(limit)) errors.limit = "limit must be a whole number above 0";
    if (Object.keys(errors).length) return reply.code(400).send(fail(errors));

    const rows = listNcrs({ status, stage, processType, supplierId, search, from, to, limit });
    return ok(rows);
  });

  app.get("/api/ncrs/:id", async (request, reply) => {
    const row = getNcrById(request.params.id);
    if (!row) return notFound(reply, request.params.id);
    return ok(row);
  });

  app.post("/api/ncrs", async (request, reply) => {
    const body = request.body ?? {};
    const errors = validateSection("quality", body);
    // Extra checks the database would otherwise refuse with a 500 (see docs/api-contract.md)
    for (const field of ["ncrPOProductionNo", "ncrSalesOrderNo"]) {
      if (!errors[field] && !maxLength(body[field], 30)) errors[field] = "Must be 30 characters or fewer";
    }
    for (const field of ["ncrItemMarked", "ncrEngineeringRequired"]) {
      if (!errors[field] && body[field] != null && typeof body[field] !== "boolean") errors[field] = "Must be true or false";
    }
    if (!errors.ncrProcessType && !PROCESS_TYPES.includes(body.ncrProcessType)) {
      errors.ncrProcessType = `Identify Process Applicable must be one of: ${PROCESS_TYPES.join(", ")}`;
    }
    if (body.ncrProcessType === "Supplier or Rec-Insp") {
      if (body.ncrSupplierId == null) errors.ncrSupplierId = "Supplier Name is required";
      else if (!rowExists("supplier", body.ncrSupplierId)) errors.ncrSupplierId = "Supplier does not exist";
    } else if (body.ncrProcessType === "WIP (Production Order)" && body.ncrSupplierId != null) {
      errors.ncrSupplierId = "Supplier must be empty for WIP (Production Order)";
    }
    if (!errors.ncrProductId && !rowExists("product", body.ncrProductId)) errors.ncrProductId = "Product does not exist";
    if (!errors.ncrQualityUserId && !rowExists("app_user", body.ncrQualityUserId, "AND usrActive = 1")) {
      errors.ncrQualityUserId = "Quality Representative must be a real, active user";
    }
    if (!errors.ncrQualityDate && !isDate(String(body.ncrQualityDate))) errors.ncrQualityDate = "Date must be like 2026-01-31";
    if (Object.keys(errors).length) return reply.code(400).send(fail(errors));

    const engineeringRequired = body.ncrEngineeringRequired ?? true;
    const now = new Date().toISOString();

    // Number, insert and history in one transaction so two requests can never get the same number
    const createNcr = db.transaction(() => {
      const { lastInsertRowid } = InsertNcr({
        ncrNumber: getNextNcrNumber(),
        ncrIsoDocumentId: 1,
        ncrProcessType: body.ncrProcessType,
        ncrSupplierId: body.ncrSupplierId ?? null,
        ncrProductId: Number(body.ncrProductId),
        ncrPOProductionNo: body.ncrPOProductionNo,
        ncrSalesOrderNo: body.ncrSalesOrderNo,
        ncrQuantityReceived: Number(body.ncrQuantityReceived),
        ncrQuantityDefective: Number(body.ncrQuantityDefective),
        ncrDefectDescription: body.ncrDefectDescription,
        // better-sqlite3 cannot store true/false, so bits are saved as 1/0
        ncrItemMarked: body.ncrItemMarked ? 1 : 0,
        ncrEngineeringRequired: engineeringRequired ? 1 : 0,
        ncrQualityUserId: Number(body.ncrQualityUserId),
        ncrQualityDate: body.ncrQualityDate,
        ncrStatus: "Active",
        ncrCreatedAt: now,
        ncrCreatedByUserId: CURRENT_USER_ID,
        ncrUpdatedAt: now,
        ncrUpdatedByUserId: CURRENT_USER_ID,
      });
      const newId = Number(lastInsertRowid);
      appendHistory({
        ncrId: newId,
        userId: CURRENT_USER_ID,
        action: ACTIONS.created,
        toStage: engineeringRequired ? "Engineering" : "Operations",
        toStatus: "Active",
      });
      return newId;
    });

    const newId = createNcr();
    return reply.code(201).send(ok(getNcrById(newId)));
  });

  // Save draft: no checking on purpose, and the stage never moves
  app.patch("/api/ncrs/:id/sections/:section", async (request, reply) => {
    const { id, section } = request.params;
    if (!SECTIONS.includes(section)) return sectionNotFound(reply, section);
    if (!getNcrById(id)) return notFound(reply, id);
    if (section !== "quality" && section !== "engineering") {
      return reply.code(400).send(fail({ _form: `Saving the ${section} section is not built yet` }));
    }

    // better-sqlite3 cannot store true/false, so bits are saved as 1/0
    const body = Object.fromEntries(Object.entries(request.body ?? {})
      .map(([key, value]) => [key, typeof value === "boolean" ? Number(value) : value]));

    const saveSection = db.transaction(() => {
      if (section === "quality") {
        // The server owns these, so they are never taken from the browser
        const { ncrNumber, ncrStatus, ncrIsoDocumentId, ...fields } = body;
        UpdateNcr(id, fields, CURRENT_USER_ID);
      } else {
        SaveNcrEngineering(id, body);
        db.prepare("UPDATE ncr SET ncrUpdatedAt = ?, ncrUpdatedByUserId = ? WHERE Id = ?")
          .run(new Date().toISOString(), CURRENT_USER_ID, Number(id));
      }
      appendHistory({ ncrId: Number(id), userId: CURRENT_USER_ID, action: ACTIONS.updated });
    });

    saveSection();
    return ok(getNcrById(id));
  });

  app.post("/api/ncrs/:id/sections/:section/submit", async (request, reply) => {
    // TODO: check, save and move the stage in the database in B4 — this saves nothing
    const { id, section } = request.params;
    const ncr = findNcr(id);
    if (!ncr) return notFound(reply, id);
    if (!SECTIONS.includes(section)) return sectionNotFound(reply, section);
    // TODO B4: pass fromStage/toStage once submit really moves the stage.
    // Stage is read from the newest history row with a toStage, so never log a move that did not happen.
    if (getNcrById(id)) {
      appendHistory({ ncrId: Number(id), userId: CURRENT_USER_ID, action: ACTIONS.sectionCompleted });
    }
    return ok(ncr);
  });
}
