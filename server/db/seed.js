import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { query, transaction } from "./index.js";
import { InsertNcr, SaveNcrEngineering, SaveNcrPurchasing, SaveNcrCloseout, STAGE_SQL } from "./ncr-repo.js";
import { hashPassword } from "../lib/password.js";
import { appendHistory, cancelledAction, ACTIONS } from "../lib/audit.js";
import { noticeFor, closedNotice, saveNotice, REINSPECTION_FAILED } from "../lib/notices.js";
import { validateSection } from "../lib/validation.js";
import { DISPLAY_STATUSES, SECTION_STAGE, displayStatus } from "../lib/workflow.js";

// Run by hand with: npm run seed (creates the tables if they are missing, then loads the sample data once)

// == SUPPLIERS
const suppliers = [
    ["Northern Castings"],
    ["Acme Steel"],
    ["Precision Components"],
    ["Westland Fasteners"],
    ["Summit Fabrication"],
    ["Acme Fasteners"],
    ["Northern Steel Supply"],
    ["Lakeshore Coatings"],
    ["Bot & Nut Co."],
    ["Niagara Castings"],
    ["Welland Polymers"],
    ["Elexar Inc."], // only used by the demo NCR typed in during the presentation (docs/data-model.md -> Sample data)
];

// == PRODUCTS
const products = [
    ["004512", "Vibrating screen side plate"],
    ["007730", "Feeder hopper liner"],
    ["001284", "Conveyor drive shaft"],
    ["009105", "Crusher jaw mounting bracket"],
    ["006420", "Hydraulic manifold block"],
    ["003318", "Discharge chute assembly"],
    ["100146", "Grade 8 flange bolts"],
    ["100245", "Stainless hex nuts"],
    ["200132", "Hot-rolled steel plate"],
    ["200269", "Structural angle iron"],
    ["300154", "Industrial powder coating"],
    ["300201", "Protective epoxy primer"],
    ["400139", "Lock nuts"],
    ["400276", "Spring washers"],
    ["500143", "Cast bearing housing"],
    ["600132", "UHMW wear strips"],
];

// == USERS. One user for each role (Quality, Engineering, Operations, Procurement) then the Administrators.
// == Keep Quality first and Engineering second: the demo user is Id 1 and requests.http uses Id 2.
const users = [
    ["Sam", "Lee", "quality@firencr.com", 1],
    ["Priya", "Shah", "engineering@firencr.com", 1],
    ["Marcus", "Cole", "operations@firencr.com", 1],
    ["Dana", "Reed", "procurement@firencr.com", 1],
    ["Tumenbayar", "Enkhbat", "tumee@firencr.com", 1],
    ["Kayden", "Foreman", "kayden@firencr.com", 1],
    ["Nathan", "Chirone", "nathan@firencr.com", 1],
    ["Nomuun", "Lastname", "nomuun@firencr.com", 1],
    ["Jack", "Torrence", "jack@firencr.com", 1],
];

// == GROUPS (roles). Each role user is only in their own group; the admin users are only Administrators.
const groups = ["Quality", "Engineering", "Operations", "Procurement", "Administrator"];
const memberships = [
    ["quality@firencr.com", "Quality"],
    ["engineering@firencr.com", "Engineering"],
    ["operations@firencr.com", "Operations"],
    ["procurement@firencr.com", "Procurement"],
    ["tumee@firencr.com", "Administrator"],
    ["kayden@firencr.com", "Administrator"],
    ["nathan@firencr.com", "Administrator"],
    ["nomuun@firencr.com", "Administrator"],
    ["jack@firencr.com", "Administrator"],
];

// == LOGINS (issue #438). Every seeded user signs in with the development password written in
// == docs/how-we-work.md (development database only).
const DEV_PASSWORD = "admin123";
const loginEmails = users.map((user) => user[2]);

// == WHO DOES WHAT in the sample data (emails from the users list above)
const QUALITY = "quality@firencr.com";
const ENGINEER = "engineering@firencr.com";
const OPERATIONS = "operations@firencr.com"; // Marcus Cole signs as the Operations Manager
const PROCUREMENT = "procurement@firencr.com";
const ADMIN = "tumee@firencr.com";

// == History actions, written the way the routes write them
const A = ACTIONS;
const CLOSED_REINSPECTION_FAILED = `${A.closed}: ${REINSPECTION_FAILED}`;
// == Stage names used in the events below
const CLOSEOUT = "Quality Close-out";

// == The seeded Cancelled NCR (2026-004): the whole reason goes on the NCR, the shortened one in its history row
const CANCEL_REASON_004 = "Raised against the wrong purchase order; the parts were never received from this supplier.";

// == NCRs (docs/data-model.md -> Sample data). 17 NCRs in all seven display statuses, numbered in the order they were made.
// == age = days ago. Each event is one history row: user, action, from/to stage, from/to status.
// == hour (UTC) is optional; it defaults to 13 + the event's place in the list, so events on one day stay in order.
// == Status, created/updated, the sign-off dates and the notices are all worked out from the events in the loop below.
const ncrs = [
    {
        // Closed, all four sections: the report demo (supplier return, CAR, follow-up)
        number: "2026-001", process: "Supplier or Rec-Insp", supplier: "Northern Castings", product: "004512",
        po: "PO-44702", sales: "SO-10184", received: 30, defective: 3,
        defect: "Three side plates have mounting holes drilled outside the drawing tolerance.", marked: 1, engineering: 1,
        events: [
            { age: 88, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
            { age: 87, user: QUALITY, action: A.sectionCompleted, from: "Quality", to: "Engineering" },
            { age: 85, user: ENGINEER, action: A.engineeringDraftSaved },
            { age: 84, user: ENGINEER, action: A.sectionCompleted, from: "Engineering", to: "Operations" },
            { age: 80, user: PROCUREMENT, action: A.purchasingDraftSaved },
            { age: 76, user: PROCUREMENT, action: A.sectionCompleted, from: "Operations", to: CLOSEOUT },
            { age: 74, user: QUALITY, action: A.sectionCompleted, from: CLOSEOUT },
            { age: 74, user: QUALITY, action: A.closed, from: CLOSEOUT, fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        // Closed, all four sections, WIP (no supplier, so no supplier return)
        number: "2026-002", process: "WIP (Production Order)", supplier: null, product: "007730",
        po: "PRD-00902", sales: "SO-10208", received: 16, defective: 2,
        defect: "Two hopper liners show an incomplete weld along the lower return flange.", marked: 1, engineering: 1,
        events: [
            { age: 74, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
            { age: 73, user: QUALITY, action: A.sectionCompleted, from: "Quality", to: "Engineering" },
            { age: 70, user: ENGINEER, action: A.sectionCompleted, from: "Engineering", to: "Operations" },
            { age: 66, user: OPERATIONS, action: A.sectionCompleted, from: "Operations", to: CLOSEOUT },
            { age: 65, user: QUALITY, action: A.sectionCompleted, from: CLOSEOUT },
            { age: 65, user: QUALITY, action: A.closed, from: CLOSEOUT, fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        // Closed, all four sections, supplier NCR scrapped on site (no return)
        number: "2026-003", process: "Supplier or Rec-Insp", supplier: "Bot & Nut Co.", product: "100146",
        po: "PO-44655", sales: "SO-10162", received: 500, defective: 25,
        defect: "Twenty-five flange bolts fail the head marking check and are not Grade 8.", marked: 1, engineering: 1,
        events: [
            { age: 63, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
            { age: 62, user: QUALITY, action: A.sectionCompleted, from: "Quality", to: "Engineering" },
            { age: 59, user: ENGINEER, action: A.sectionCompleted, from: "Engineering", to: "Operations" },
            { age: 55, user: PROCUREMENT, action: A.sectionCompleted, from: "Operations", to: CLOSEOUT },
            { age: 54, user: QUALITY, action: A.sectionCompleted, from: CLOSEOUT },
            { age: 54, user: QUALITY, action: A.closed, from: CLOSEOUT, fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        // Cancelled by an Administrator (B23): Closed with a cancel reason, the stage stays where it stopped
        number: "2026-004", process: "Supplier or Rec-Insp", supplier: "Welland Polymers", product: "600132",
        po: "PO-44890", sales: "SO-10288", received: 60, defective: 4,
        defect: "Four UHMW wear strips are 3 mm under the ordered thickness.", marked: 1, engineering: 0,
        cancelReason: CANCEL_REASON_004,
        events: [
            { age: 45, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
            { age: 44, user: QUALITY, action: A.sectionCompleted, from: "Quality", to: "Operations" },
            { age: 43, user: ADMIN, action: cancelledAction(CANCEL_REASON_004), from: "Operations", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        // Closed because the re-inspection failed: Quality's close-out closed it and opened 2026-012 for Quality
        number: "2026-005", process: "Supplier or Rec-Insp", supplier: "Precision Components", product: "001284",
        po: "PO-44966", sales: "SO-10331", received: 14, defective: 2,
        defect: "Two shafts have excessive runout at the coupling end and cannot be corrected to tolerance.", marked: 1, engineering: 1,
        replacedBy: "2026-012",
        events: [
            { age: 30, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
            { age: 29, user: QUALITY, action: A.sectionCompleted, from: "Quality", to: "Engineering" },
            { age: 26, user: ENGINEER, action: A.sectionCompleted, from: "Engineering", to: "Operations" },
            { age: 22, user: PROCUREMENT, action: A.purchasingDraftSaved },
            { age: 8, user: PROCUREMENT, action: A.sectionCompleted, from: "Operations", to: CLOSEOUT },
            { age: 6, hour: 14, user: QUALITY, action: A.sectionCompleted, from: CLOSEOUT },
            { age: 6, hour: 14, user: QUALITY, action: CLOSED_REINSPECTION_FAILED, from: CLOSEOUT, fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        // With Quality (close-out), close-out draft saved: Purchasing finished, in the Quality user's My drafts
        number: "2026-006", process: "Supplier or Rec-Insp", supplier: "Northern Castings", product: "009105",
        po: "PO-44940", sales: "SO-10302", received: 32, defective: 3,
        defect: "Three brackets have casting porosity visible at the machined bearing face.", marked: 1, engineering: 1,
        events: [
            { age: 26, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
            { age: 25, user: QUALITY, action: A.sectionCompleted, from: "Quality", to: "Engineering" },
            { age: 21, user: ENGINEER, action: A.sectionCompleted, from: "Engineering", to: "Operations" },
            { age: 5, user: OPERATIONS, action: A.sectionCompleted, from: "Operations", to: CLOSEOUT },
            { age: 2, user: QUALITY, action: A.closeoutDraftSaved },
        ],
    },
    {
        // With Purchasing: WIP, so Purchasing has no supplier return to fill in
        number: "2026-007", process: "WIP (Production Order)", supplier: null, product: "006420",
        po: "PRD-00983", sales: "SO-10320", received: 10, defective: 1,
        defect: "A manifold block port was tapped off-axis during in-house machining.", marked: 1, engineering: 1,
        events: [
            { age: 20, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
            { age: 19, user: QUALITY, action: A.sectionCompleted, from: "Quality", to: "Engineering" },
            { age: 17, user: ENGINEER, action: A.engineeringDraftSaved },
            { age: 15, user: ENGINEER, action: A.sectionCompleted, from: "Engineering", to: "Operations" },
        ],
    },
    {
        // With Purchasing: Engineering not required, so Quality sent it straight to Purchasing
        number: "2026-008", process: "Supplier or Rec-Insp", supplier: "Lakeshore Coatings", product: "300154",
        po: "PO-44611", sales: "SO-10150", received: 40, defective: 5,
        defect: "Five drums of powder coating are past the shelf-life date printed on the label.", marked: 1, engineering: 0,
        events: [
            { age: 16, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
            { age: 15, user: QUALITY, action: A.updated },
            { age: 15, user: QUALITY, action: A.sectionCompleted, from: "Quality", to: "Operations" },
        ],
    },
    {
        // With Purchasing, Purchasing draft saved: in the Procurement user's My drafts
        number: "2026-009", process: "Supplier or Rec-Insp", supplier: "Acme Fasteners", product: "400139",
        po: "PO-44930", sales: "SO-10295", received: 300, defective: 18,
        defect: "Eighteen lock nuts have stripped nylon inserts and do not hold torque.", marked: 1, engineering: 1,
        events: [
            { age: 14, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
            { age: 13, user: QUALITY, action: A.sectionCompleted, from: "Quality", to: "Engineering" },
            { age: 11, user: ENGINEER, action: A.sectionCompleted, from: "Engineering", to: "Operations" },
            { age: 3, user: PROCUREMENT, action: A.purchasingDraftSaved },
        ],
    },
    {
        // With Engineering, nothing started
        number: "2026-010", process: "Supplier or Rec-Insp", supplier: "Westland Fasteners", product: "006420",
        po: "PO-44849", sales: "SO-10236", received: 100, defective: 8,
        defect: "Eight M12 ports have damaged threads and cannot achieve the specified engagement.", marked: 1, engineering: 1,
        events: [
            { age: 12, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
            { age: 11, user: QUALITY, action: A.sectionCompleted, from: "Quality", to: "Engineering" },
        ],
    },
    {
        // With Engineering, Engineering draft saved: in the engineer's My drafts
        number: "2026-011", process: "WIP (Production Order)", supplier: null, product: "003318",
        po: "PRD-00944", sales: "SO-10255", received: 6, defective: 1,
        defect: "One discharge chute assembly is missing the specified stiffener plate.", marked: 1, engineering: 1,
        events: [
            { age: 9, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
            { age: 8, user: QUALITY, action: A.sectionCompleted, from: "Quality", to: "Engineering" },
            { age: 6, user: ENGINEER, action: A.engineeringDraftSaved },
        ],
    },
    {
        // With Quality: the new NCR opened when 2026-005 failed re-inspection. closeNcr copies the Quality fields
        // and the person who closed 2026-005 creates it (same time as that close)
        number: "2026-012", replaces: "2026-005",
        events: [
            { age: 6, hour: 14, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
        ],
    },
    {
        // With Engineering, nothing started
        number: "2026-013", process: "Supplier or Rec-Insp", supplier: "Summit Fabrication", product: "007730",
        po: "PO-44901", sales: "SO-10271", received: 18, defective: 2,
        defect: "Two liner panels are bowed and exceed the flatness tolerance at the mating edge.", marked: 1, engineering: 1,
        events: [
            { age: 5, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
            { age: 4, user: QUALITY, action: A.sectionCompleted, from: "Quality", to: "Engineering" },
        ],
    },
    {
        // With Quality
        number: "2026-014", process: "Supplier or Rec-Insp", supplier: "Westland Fasteners", product: "100245",
        po: "PO-44988", sales: "SO-10345", received: 200, defective: 10,
        defect: "Ten stainless hex nuts show rust spots and fail the salt-spray sample.", marked: 1, engineering: 0,
        events: [
            { age: 4, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
        ],
    },
    {
        // With Quality, edited once
        number: "2026-015", process: "Supplier or Rec-Insp", supplier: "Acme Steel", product: "200269",
        po: "PO-45002", sales: "SO-10352", received: 50, defective: 5,
        defect: "Five angle iron lengths are twisted beyond the straightness tolerance.", marked: 1, engineering: 1,
        events: [
            { age: 3, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
            { age: 2, user: QUALITY, action: A.updated },
        ],
    },
    {
        // With Quality, WIP
        number: "2026-016", process: "WIP (Production Order)", supplier: null, product: "004512",
        po: "PRD-00925", sales: "SO-10241", received: 12, defective: 2,
        defect: "Two side plates were laser cut with the slot pattern mirrored.", marked: 1, engineering: 1,
        events: [
            { age: 2, user: QUALITY, action: A.created, to: "Quality", toStatus: "Active" },
        ],
    },
    {
        // Draft: saved but Quality not submitted, so only some fields are filled in. In the Quality user's My drafts
        number: "2026-017", draft: true, process: "Supplier or Rec-Insp", supplier: "Niagara Castings", product: "500143",
        po: "PO-45021", sales: null, received: null, defective: null,
        defect: "Cracks near the lubrication port on some housings. Count still to be confirmed.", marked: null, engineering: 1,
        events: [
            { age: 1, user: QUALITY, action: A.draftSaved, to: "Quality", toStatus: "Active" },
        ],
    },
];

// == ENGINEERING SECTIONS, keyed by NCR number. Finished when the history has "Section completed" out of Engineering:
// == then the engineer and the date are filled in from that row (and the revision date when the drawing changes).
// == Otherwise it is a saved draft and keeps only what is written here.
const engineering = {
    "2026-001": { disposition: "Rework", steps: "Re-drill the mounting holes to the drawing position and ream to size.", customerNotify: 0, drawingUpdate: 1, originalRev: "B", updatedRev: "C" },
    "2026-002": { disposition: "Repair", steps: "Grind out the incomplete weld, re-weld the lower return flange and inspect with dye penetrant.", customerNotify: 0, drawingUpdate: 0, originalRev: "C" },
    "2026-003": { disposition: "Scrap", customerNotify: 1, drawingUpdate: 0, originalRev: "B" },
    "2026-005": { disposition: "Rework", steps: "Straighten the shafts in the press and re-grind the coupling journal to size.", customerNotify: 0, drawingUpdate: 0, originalRev: "A" },
    "2026-006": { disposition: "Scrap", customerNotify: 1, drawingUpdate: 1, originalRev: "E", updatedRev: "F" },
    "2026-007": { disposition: "Rework", steps: "Plug the off-axis port, then re-drill and tap it with the corrected fixture offset.", customerNotify: 0, drawingUpdate: 0, originalRev: "D" },
    "2026-009": { disposition: "Repair", steps: "Sort the lot, replace the failing lock nuts from stock and re-torque test a sample.", customerNotify: 0, drawingUpdate: 1, originalRev: "A", updatedRev: "B" },
    "2026-011": { disposition: "Rework", steps: "Fit and weld the missing stiffener plate to the drawing." },
};

// == PURCHASING SECTIONS, keyed by NCR number. Finished when the history has "Section completed" out of Purchasing
// == (stage "Operations"): then the Operations Manager and the date are filled in from that row.
// == followUpIn / replacementIn are days after that sign-off.
// == A WIP NCR leaves the supplier return empty. Otherwise it is a saved draft and keeps only what is written here.
const purchasing = {
    "2026-001": {
        decision: "Return to Supplier (rework / replacement)", carRaised: 1, carNumber: "CAR-2026-004",
        followUp: 1, followUpType: "Supplier audit of the drilling fixture", followUpIn: 30,
        returnRequested: 1, rmaNumber: "RMA-NC-58120", carrierName: "Purolator Freight", carrierAccountNo: "PF-220481",
        replacementIn: 14, sapReturnDone: 1, creditExpected: 1, billSupplier: 0,
    },
    "2026-002": { decision: "Rework In-House", carRaised: 0, followUp: 0 },
    "2026-003": {
        decision: "Scrap in House", carRaised: 1, carNumber: "CAR-2026-011", followUp: 0,
        returnRequested: 0, disposeOnSite: 1, replacementIn: 10, sapReturnDone: 0, creditExpected: 1, billSupplier: 1,
    },
    "2026-005": {
        decision: "Return to Supplier (rework / replacement)", carRaised: 1, carNumber: "CAR-2026-019",
        followUp: 1, followUpType: "Re-inspect the replacement shafts on arrival", followUpIn: 10,
        returnRequested: 1, rmaNumber: "RMA-PC-7731", carrierName: "Day & Ross", carrierAccountNo: "DR-88104",
        replacementIn: 10, sapReturnDone: 1, creditExpected: 0, billSupplier: 1,
    },
    "2026-006": {
        decision: "Scrap in House", carRaised: 0, followUp: 0,
        returnRequested: 0, disposeOnSite: 1, sapReturnDone: 1, creditExpected: 1, billSupplier: 0,
    },
    "2026-009": {
        decision: "Return to Supplier (rework / replacement)", carRaised: 1, carNumber: "CAR-2026-027",
        returnRequested: 1, rmaNumber: "RMA-AF-30215",
    },
};

// == CLOSE-OUT SECTIONS, keyed by NCR number. Finished when the history has "Section completed" out of close-out:
// == then the inspector (the Quality user) and the date are filled in from that row. reinspect 0 = failed (the NCR
// == was replaced). Otherwise it is a saved draft and keeps only what is written here.
const closeout = {
    "2026-001": { reinspect: 1 },
    "2026-002": { reinspect: 1 },
    "2026-003": { reinspect: 1 },
    "2026-005": { reinspect: 0 },
    "2026-006": { reinspect: 1 },
};

// == The section each stage belongs to (the reverse of SECTION_STAGE), for the notice a "Section completed" makes
const SECTION_BY_STAGE = Object.fromEntries(Object.entries(SECTION_STAGE).map(([section, stage]) => [stage, section]));

// == A notice nobody acted on counts as read after this many days
const NOTICE_READ_AFTER = 16;

// == The demo NCR is NOT seeded: it is typed in live during the presentation (docs/data-model.md -> Sample data)

// == HELPER FUNCTIONS == //


// == Helper Function to get ISO date used for the Requirement created_at and updated_at fields in the Database.
// == A negative number of days is in the future (e.g. a follow-up date).
function dateDaysAgo(days, hour = 9, minute = 0) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - days);
    date.setUTCHours(hour, minute, 0, 0);
    return date.toISOString();
}

// == The time of one history event (hour defaults to 13 + its place in the list, so a day's events stay in order)
function eventTime(event, index) {
    return dateDaysAgo(event.age, event.hour ?? 13 + index);
}

// == The "Section completed" event out of a stage, or undefined when that section was never finished
function completedEvent(events, stage) {
    return events.find((event) => event.action === ACTIONS.sectionCompleted && event.from === stage);
}

// == Helper Function to find id for the References for the NCR (table and column are fixed names from this file)
async function lookupId(run, table, column, value) {
    const rows = await run(`SELECT Id FROM ${table} WHERE ${column} = $1`, [value]);
    return rows[0].Id;
}

// == Stops the seed when a finished section would not pass its submit check (server/lib/validation.js)
function checkSection(section, number, data, isWip) {
    const errors = validateSection(section, data, { isWip });
    if (Object.keys(errors).length) {
        throw new Error(`Seed NCR ${number}, ${section} section: ${JSON.stringify(errors)}`);
    }
}

// == The engineering row for an NCR: a finished one is signed on the day it was completed
async function engineeringRow(eng, events, userId) {
    const done = completedEvent(events, "Engineering");
    const signed = done ? eventTime(done, events.indexOf(done)).slice(0, 10) : null;
    return {
        engDisposition: eng.disposition ?? null,
        engDispositionSteps: eng.steps ?? null,
        engCustomerNotify: eng.customerNotify ?? null,
        engDrawingUpdate: eng.drawingUpdate ?? null,
        engOriginalRev: eng.originalRev ?? null,
        engUpdatedRev: eng.updatedRev ?? null,
        engRevisionDate: done && eng.drawingUpdate ? signed : null,
        engEngineerUserId: done ? await userId(ENGINEER) : null,
        engDate: signed,
    };
}

// == The purchasing row for an NCR: a finished one is signed on the day it was completed
async function purchasingRow(pur, events, userId) {
    const done = completedEvent(events, "Operations");
    const signedAge = done ? done.age : null;
    const signed = done ? eventTime(done, events.indexOf(done)).slice(0, 10) : null;
    const after = (days) => (done && days != null ? dateDaysAgo(signedAge - days).slice(0, 10) : null);
    return {
        purDecision: pur.decision ?? null,
        purCARRaised: pur.carRaised ?? null,
        purCARNumber: pur.carNumber ?? null,
        purFollowUpRequired: pur.followUp ?? null,
        purFollowUpType: pur.followUpType ?? null,
        purFollowUpDate: after(pur.followUpIn),
        purReturnRequested: pur.returnRequested ?? null,
        purRMANumber: pur.rmaNumber ?? null,
        purCarrierName: pur.carrierName ?? null,
        purCarrierAccountNo: pur.carrierAccountNo ?? null,
        purDisposeOnSite: pur.disposeOnSite ?? null,
        purReplacementDate: after(pur.replacementIn),
        purSapReturnDone: pur.sapReturnDone ?? null,
        purCreditExpected: pur.creditExpected ?? null,
        purBillSupplier: pur.billSupplier ?? null,
        purManagerUserId: done ? await userId(OPERATIONS) : null,
        purDate: signed,
    };
}

// == The close-out row for an NCR: a finished one is re-inspected and signed on the day it was completed
async function closeoutRow(clo, events, userId) {
    const done = completedEvent(events, CLOSEOUT);
    return {
        cloReinspectAcceptable: clo.reinspect ?? null,
        cloInspectorUserId: done ? await userId(QUALITY) : null,
        cloInspectDate: done ? eventTime(done, events.indexOf(done)).slice(0, 10) : null,
    };
}


// == END OF HELPERS == //


// == Creates the tables if they are missing (schema.sql uses CREATE TABLE IF NOT EXISTS)
async function applySchema() {
    const here = path.dirname(fileURLToPath(import.meta.url));
    await query(fs.readFileSync(path.join(here, "schema.sql"), "utf8"));
}

// == Groups, memberships and development passwords. Safe to run any number of times, and it runs
// == even when the NCRs were seeded before login existed. A password is only set while the user has none.
async function seedAuth() {
    for (const name of groups) {
        await query("INSERT INTO user_group (grpName) VALUES ($1) ON CONFLICT DO NOTHING", [name]);
    }
    for (const [email, group] of memberships) {
        await query(`INSERT INTO user_group_member (ugmUserId, ugmGroupId)
                     SELECT app_user.Id, user_group.Id FROM app_user, user_group
                     WHERE lower(app_user.usrEmail) = lower($1) AND user_group.grpName = $2
                     ON CONFLICT DO NOTHING`, [email, group]);
    }
    for (const email of loginEmails) {
        await query("UPDATE app_user SET usrPasswordHash = $1 WHERE lower(usrEmail) = lower($2) AND usrPasswordHash IS NULL",
            [await hashPassword(DEV_PASSWORD), email]);
    }
}

// == Suppliers and products for the pickers. Only adds the missing ones, so a supplier added to the list
// == above also reaches a database whose NCRs were seeded before (the demo's Good data needs Elexar Inc.)
async function seedCatalog(run = query) {
    for (const [name] of suppliers) {
        await run("INSERT INTO supplier (supName) VALUES ($1) ON CONFLICT DO NOTHING", [name]);
    }
    for (const product of products) {
        await run("INSERT INTO product (prodSAPNumber, prodDescription) VALUES ($1, $2) ON CONFLICT DO NOTHING", product);
    }
}

// == Prints how many NCRs have each display status, so a fresh seed can be checked at a glance
async function printSummary() {
    const rows = await query(`SELECT ncr.ncrStatus, ncr.ncrIsDraft, ncr.ncrCancelReason, ${STAGE_SQL} AS ncrStage FROM ncr`);
    const counts = Object.fromEntries(DISPLAY_STATUSES.map((status) => [status, 0]));
    for (const row of rows) counts[displayStatus(row)] += 1;
    console.log(Object.entries(counts).map(([status, n]) => `${status}: ${n}`).join(", "));
}

// == Seeds the database with Inital NCR Data. Safe to run twice: it skips when NCRs already exist
export async function seedDatabase() {
    await applySchema();

    // == if there are values return already seeded
    const count = (await query("SELECT COUNT(*)::int AS n FROM ncr"))[0].n;
    if (count > 0) {
        await seedCatalog();
        await seedAuth();
        console.log("Already seeded (suppliers, products, groups and logins checked)");
        return;
    }

    // == Transaction to ensure if Insert Failure no Updates are confirmed to the Database
    await transaction(async (run) => {

        // == Below Insert all Supplier, User, Products and Groups into there Tables (Part of the Transaction to rollback if failure)
        // == (the notices below go to groups, so the groups are needed here; seedAuth adds the members after)
        await seedCatalog(run);
        for (const user of users) {
            await run("INSERT INTO app_user (usrFirstName, usrLastName, usrEmail, usrActive) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", user);
        }
        for (const name of groups) {
            await run("INSERT INTO user_group (grpName) VALUES ($1) ON CONFLICT DO NOTHING", [name]);
        }

        let isoDocumentId = (await run("SELECT Id FROM iso_document WHERE isoDocumentNo = $1 LIMIT 1", ["OPS-00011"]))[0]?.Id;
        if (!isoDocumentId) {
            isoDocumentId = (await run(`
                INSERT INTO iso_document (isoDocumentNo, isoTitle, isoAuthor, isoDocumentDate, isoApprovedBy, isoRevisionNo, isoRevisionDate)
                VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING Id
            `, ["OPS-00011", "Non-Conformance Report", "L. Nicholls", "2013-08-12", "L. Pentland, Operations Manager", "013", "2020-07-14"]))[0].Id;
        }

        const userId = (email) => lookupId(run, "app_user", "usrEmail", email);
        const byNumber = new Map(ncrs.map((ncr) => [ncr.number, ncr]));

        // == Inserts the NCRs and their histories into the database
        const idsByNumber = new Map();

        // == One NCR at a time, oldest first: the row, its sections, its history and its notices
        for (const entry of ncrs) {
            // A replacement NCR has the Quality fields of the one it replaces (closeNcr copies them)
            const source = entry.replaces ? byNumber.get(entry.replaces) : entry;
            const ncr = { ...source, ...entry };
            const events = ncr.events;
            const firstEvent = events[0];
            const lastEvent = events[events.length - 1];
            const closed = events.some((event) => event.toStatus === "Closed");
            // The Quality sign-off is the day Quality was submitted (copied from the old NCR for a replacement), or the day it was made
            const qualityEvent = completedEvent(source.events, "Quality") ?? source.events[0];
            const isWip = ncr.process === "WIP (Production Order)";

            const row = {
                ncrNumber: ncr.number,
                ncrIsoDocumentId: isoDocumentId,
                ncrProcessType: ncr.process,
                ncrSupplierId: ncr.supplier ? await lookupId(run, "supplier", "supName", ncr.supplier) : null,
                ncrProductId: await lookupId(run, "product", "prodSAPNumber", ncr.product),
                ncrPOProductionNo: ncr.po,
                ncrSalesOrderNo: ncr.sales,
                ncrQuantityReceived: ncr.received,
                ncrQuantityDefective: ncr.defective,
                ncrDefectDescription: ncr.defect,
                ncrItemMarked: ncr.marked,
                ncrEngineeringRequired: ncr.engineering,
                ncrQualityUserId: ncr.draft ? null : await userId(QUALITY),
                ncrQualityDate: ncr.draft ? null : eventTime(qualityEvent, source.events.indexOf(qualityEvent)).slice(0, 10),
                ncrStatus: closed ? "Closed" : "Active",
                ncrIsDraft: ncr.draft ? 1 : 0,
                ncrCreatedAt: eventTime(firstEvent, 0),
                ncrCreatedByUserId: await userId(firstEvent.user),
                ncrUpdatedAt: eventTime(lastEvent, events.length - 1),
                ncrUpdatedByUserId: await userId(lastEvent.user),
            };
            if (!ncr.draft) checkSection("quality", ncr.number, row, isWip);
            const ncrId = await InsertNcr(row, run);
            idsByNumber.set(ncr.number, ncrId);
            if (ncr.cancelReason) {
                await run("UPDATE ncr SET ncrCancelReason = $1 WHERE Id = $2", [ncr.cancelReason, ncrId]);
            }

            // == Engineering, Purchasing and Close-out sections. A draft keeps only the fields that were filled in, a finished one passes the submit check.
            const eng = engineering[ncr.number] && await engineeringRow(engineering[ncr.number], events, userId);
            if (eng) {
                if (eng.engDate) checkSection("engineering", ncr.number, eng, isWip);
                await SaveNcrEngineering(ncrId, eng, run);
            }
            if (purchasing[ncr.number]) {
                const pur = await purchasingRow(purchasing[ncr.number], events, userId);
                if (pur.purDate) checkSection("purchasing", ncr.number, pur, isWip);
                await SaveNcrPurchasing(ncrId, pur, run);
            }
            if (closeout[ncr.number]) {
                const clo = await closeoutRow(closeout[ncr.number], events, userId);
                if (clo.cloInspectDate) checkSection("closeout", ncr.number, clo, isWip);
                await SaveNcrCloseout(ncrId, clo, run);
            }

            // == History, and the notice each submit makes (the same messages the routes write, from server/lib/notices.js)
            for (const [index, event] of events.entries()) {
                const at = eventTime(event, index);
                const eventUserId = await userId(event.user);
                await appendHistory({
                    ncrId, userId: eventUserId, action: event.action,
                    fromStage: event.from, toStage: event.to, fromStatus: event.fromStatus, toStatus: event.toStatus, at,
                }, run);

                if (event.action !== ACTIONS.sectionCompleted) continue;
                const named = { ncrNumber: ncr.number };
                const notice = event.from === CLOSEOUT
                    ? closedNotice(named, ncr.replacedBy)
                    : noticeFor(SECTION_BY_STAGE[event.from], named, { engDisposition: eng?.engDisposition }, event.to);
                if (!notice) continue;
                await saveNotice(notice, { Id: ncrId, ncrNumber: ncr.number }, eventUserId, run, at);
                // == Read once someone worked on the NCR after it (a close-out close has nobody after it) or after
                // == NOTICE_READ_AFTER days; the rest are still unread in the bell
                const actedOn = event.from !== CLOSEOUT && index < events.length - 1;
                if (actedOn || event.age >= NOTICE_READ_AFTER) {
                    await run("UPDATE notification SET notReadAt = $1::timestamptz + interval '1 hour' WHERE notNCRId = $2 AND notCreatedAt = $1",
                        [at, ncrId]);
                }
            }
        }

        // == Links each NCR that failed re-inspection to the NCR opened in its place
        for (const ncr of ncrs.filter((entry) => entry.replacedBy)) {
            await run("UPDATE ncr SET ncrReplacementId = $1 WHERE Id = $2", [idsByNumber.get(ncr.replacedBy), idsByNumber.get(ncr.number)]);
        }

    });

    await seedAuth();
    console.log(`Seeded ${ncrs.length} NCRs, ${users.length} users, their sections, history and notices`);
    await printSummary();
}

await seedDatabase();
process.exit(0); // the connection pool would otherwise keep the script open
