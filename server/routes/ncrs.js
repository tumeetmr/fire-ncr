// TODO: replace everything in this file with real database reads/writes in B4.
// The fake NCRs below use the exact field names from docs/data-model.md and the
// shapes from docs/api-contract.md, so the pages can be built against them now.

import { notifyNextGroup } from "../services/email.js";

const SECTIONS = ["quality", "engineering", "operations", "procurement", "closure"];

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

// The list endpoint returns a short summary per NCR, not the whole thing
function toSummary(ncr) {
  return {
    Id: ncr.Id,
    ncrNumber: ncr.ncrNumber,
    ncrStatus: ncr.ncrStatus,
    ncrStage: ncr.ncrStage,
    ncrProcessType: ncr.ncrProcessType,
    supplier: ncr.supplier,
    product: ncr.product,
    ncrPOProductionNo: ncr.ncrPOProductionNo,
    ncrSalesOrderNo: ncr.ncrSalesOrderNo,
    ncrQuantityDefective: ncr.ncrQuantityDefective,
    ncrQualityDate: ncr.ncrQualityDate,
    ncrCreatedAt: ncr.ncrCreatedAt,
    ncrUpdatedAt: ncr.ncrUpdatedAt,
  };
}

// Where the NCR goes after each section is submitted (docs/api-contract.md).
// Closure is the last section, so nobody is emailed after it.
function nextStage(ncr, section) {
  switch (section) {
    case "quality": return ncr.ncrEngineeringRequired === false ? "Operations" : "Engineering";
    case "engineering": return "Operations";
    case "operations": return "Procurement";
    case "procurement": return "Quality Close-out";
    default: return null;
  }
}

function findNcr(id) {
  return fakeNcrs.find((ncr) => ncr.Id === Number(id));
}

function notFound(reply, id) {
  return reply.code(404).send({ ok: false, errors: { _form: `NCR ${id} was not found` } });
}

function sectionNotFound(reply, section) {
  return reply.code(404).send({ ok: false, errors: { _form: `Section ${section} does not exist` } });
}

export default async function ncrRoutes(app) {
  app.get("/api/ncrs", async (request, reply) => {
    // TODO: read from the database in B4 (only status and limit are faked here)
    const { status, limit } = request.query;
    if (status !== undefined && status !== "Active" && status !== "Closed") {
      return reply.code(400).send({ ok: false, errors: { status: "status must be Active or Closed" } });
    }

    let list = [...fakeNcrs].sort((a, b) => b.ncrCreatedAt.localeCompare(a.ncrCreatedAt));
    if (status) list = list.filter((ncr) => ncr.ncrStatus === status);
    if (limit) list = list.slice(0, Number(limit));

    return { ok: true, data: list.map(toSummary) };
  });

  app.get("/api/ncrs/:id", async (request, reply) => {
    // TODO: read from the database in B4
    const ncr = findNcr(request.params.id);
    if (!ncr) return notFound(reply, request.params.id);
    return { ok: true, data: ncr };
  });

  app.post("/api/ncrs", async (request, reply) => {
    // TODO: validate and insert into the database in B4 — this saves nothing
    const newNcr = {
      ...fakeNcrs[0],
      ...request.body,
      Id: 14,
      ncrNumber: "2026-014",
      ncrStatus: "Active",
      engineering: null,
    };
    newNcr.ncrStage = nextStage(newNcr, "quality");
    await notifyNextGroup(newNcr, newNcr.ncrStage, request.log);
    return reply.code(201).send({ ok: true, data: newNcr });
  });

  app.patch("/api/ncrs/:id/sections/:section", async (request, reply) => {
    // TODO: save the section to the database in B4 — this saves nothing
    const { id, section } = request.params;
    const ncr = findNcr(id);
    if (!ncr) return notFound(reply, id);
    if (!SECTIONS.includes(section)) return sectionNotFound(reply, section);
    return { ok: true, data: ncr };
  });

  app.post("/api/ncrs/:id/sections/:section/submit", async (request, reply) => {
    // TODO: check, save and move the stage in the database in B4 — this saves nothing
    const { id, section } = request.params;
    const ncr = findNcr(id);
    if (!ncr) return notFound(reply, id);
    if (!SECTIONS.includes(section)) return sectionNotFound(reply, section);

    const stage = nextStage(ncr, section);
    if (stage) await notifyNextGroup(ncr, stage, request.log);
    return { ok: true, data: ncr };
  });
}
