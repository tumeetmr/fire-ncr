import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { query, transaction } from "./index.js";
import { hashPassword } from "../lib/password.js";
import { cancelledAction } from "../lib/audit.js";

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

// == The seeded Cancelled NCR (2026-025): the whole reason goes on the NCR, the shortened one in its history row
const CANCEL_REASON_025 = "Raised against the wrong purchase order; the parts were never received from this supplier.";

// == NCR TEMPLATES
const ncrs = [
    {
        number: "2026-001", age: 22, process: "Supplier or Rec-Insp", supplier: "Northern Castings", product: "004512",
        po: "PO-44702", sales: "SO-10184", received: 30, defective: 3,
        defect: "Three side plates have mounting holes drilled outside the drawing tolerance.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 22, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 21, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 18, user: "engineering@firencr.com", action: "Updated", to: "Engineering" },
        ],
    },
    {
        number: "2026-002", age: 20, process: "WIP (Production Order)", supplier: null, product: "007730",
        po: "PRD-00902", sales: "SO-10208", received: 16, defective: 2,
        defect: "Two hopper liners show an incomplete weld along the lower return flange.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Closed",
        events: [
            { age: 20, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 19, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 16, user: "engineering@firencr.com", action: "Section completed", from: "Engineering", to: "Operations" },
            { age: 13, user: "operations@firencr.com", action: "Closed", from: "Operations", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-003", age: 19, process: "Supplier or Rec-Insp", supplier: "Acme Steel", product: "001284",
        po: "PO-44810", sales: "SO-10214", received: 12, defective: 1,
        defect: "Drive shaft keyway is undersize and the key will not seat correctly.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Closed",
        events: [
            { age: 19, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 18, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 15, user: "engineering@firencr.com", action: "Section completed", from: "Engineering", to: "Operations" },
            { age: 12, user: "operations@firencr.com", action: "Closed", from: "Operations", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-004", age: 17, process: "Supplier or Rec-Insp", supplier: "Precision Components", product: "009105",
        po: "PO-44834", sales: "SO-10228", received: 24, defective: 4,
        defect: "Four mounting brackets have burrs around the machined bolt holes.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Closed",
        events: [
            { age: 17, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 16, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 14, user: "engineering@firencr.com", action: "Section completed", from: "Engineering", to: "Operations" },
            { age: 10, user: "operations@firencr.com", action: "Closed", from: "Operations", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-005", age: 16, process: "Supplier or Rec-Insp", supplier: "Westland Fasteners", product: "006420",
        po: "PO-44849", sales: "SO-10236", received: 100, defective: 8,
        defect: "Eight M12 ports have damaged threads and cannot achieve the specified engagement.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Closed",
        events: [
            { age: 16, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 15, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 12, user: "engineering@firencr.com", action: "Section completed", from: "Engineering", to: "Procurement" },
            { age: 8, user: "procurement@firencr.com", action: "Closed", from: "Procurement", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-006", age: 14, process: "WIP (Production Order)", supplier: null, product: "003318",
        po: "PRD-00944", sales: "SO-10255", received: 6, defective: 1,
        defect: "One discharge chute assembly is missing the specified stiffener plate.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 14, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 13, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 11, user: "engineering@firencr.com", action: "Updated", to: "Engineering" },
        ],
    },
    {
        number: "2026-007", age: 12, process: "Supplier or Rec-Insp", supplier: "Summit Fabrication", product: "007730",
        po: "PO-44901", sales: "SO-10271", received: 18, defective: 2,
        defect: "Two liner panels are bowed and exceed the flatness tolerance at the mating edge.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 12, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 11, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 9, user: "engineering@firencr.com", action: "Section completed", from: "Engineering", to: "Operations" },
        ],
    },
    {
        number: "2026-008", age: 10, process: "Supplier or Rec-Insp", supplier: "Acme Steel", product: "004512",
        po: "PO-44922", sales: "SO-10288", received: 20, defective: 2,
        defect: "Protective coating is chipped on two plates; drawing and dimensions remain conforming.", marked: 1, engineering: 0, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 10, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 9, user: "quality@firencr.com", action: "Updated", to: "Quality" },
            { age: 7, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Operations" },
        ],
    },
    {
        number: "2026-009", age: 8, process: "Supplier or Rec-Insp", supplier: "Northern Castings", product: "009105",
        po: "PO-44940", sales: "SO-10302", received: 32, defective: 3,
        defect: "Three brackets have casting porosity visible at the machined bearing face.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 8, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 7, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 5, user: "engineering@firencr.com", action: "Section completed", from: "Engineering", to: "Procurement" },
        ],
    },
    {
        number: "2026-010", age: 6, process: "WIP (Production Order)", supplier: null, product: "006420",
        po: "PRD-00983", sales: "SO-10320", received: 10, defective: 1,
        defect: "A manifold block port was tapped off-axis during in-house machining.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 6, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 5, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
        ],
    },
    {
        number: "2026-011", age: 5, process: "Supplier or Rec-Insp", supplier: "Precision Components", product: "001284",
        po: "PO-44966", sales: "SO-10331", received: 14, defective: 2,
        defect: "Two shafts have excessive runout at the coupling end and cannot be corrected to tolerance.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Closed", replacement: "2026-012",
        events: [
            { age: 5, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 4, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 2, user: "engineering@firencr.com", action: "Updated", to: "Engineering" },
            { age: 1, user: "quality@firencr.com", action: "Closed", from: "Engineering", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-012", age: 2, process: "Supplier or Rec-Insp", supplier: "Precision Components", product: "001284",
        po: "PO-44966-R", sales: "SO-10331", received: 12, defective: 2,
        defect: "Replacement report for the two nonconforming drive shafts on PO-44966.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 2, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 1, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
        ],
    },
    {
        number: "2026-013", age: 30, process: "Supplier or Rec-Insp", supplier: "Lakeshore Coatings", product: "300154",
        po: "PO-44611", sales: "SO-10150", received: 40, defective: 5,
        defect: "Five drums of powder coating are past the shelf-life date printed on the label.", marked: 1, engineering: 0, qualityUser: "quality@firencr.com", status: "Closed",
        events: [
            { age: 30, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 28, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Operations" },
            { age: 25, user: "operations@firencr.com", action: "Closed", from: "Operations", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-014", age: 27, process: "Supplier or Rec-Insp", supplier: "Bot & Nut Co.", product: "100146",
        po: "PO-44655", sales: "SO-10162", received: 500, defective: 25,
        defect: "Twenty-five flange bolts fail the head marking check and are not Grade 8.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Closed",
        events: [
            { age: 27, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 26, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 23, user: "engineering@firencr.com", action: "Section completed", from: "Engineering", to: "Procurement" },
            { age: 19, user: "procurement@firencr.com", action: "Closed", from: "Procurement", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-015", age: 25, process: "WIP (Production Order)", supplier: null, product: "003318",
        po: "PRD-00871", sales: "SO-10170", received: 8, defective: 2,
        defect: "Two discharge chutes were cut 6 mm short on the lower lip.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Closed",
        events: [
            { age: 25, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 24, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 21, user: "engineering@firencr.com", action: "Section completed", from: "Engineering", to: "Operations" },
            { age: 17, user: "operations@firencr.com", action: "Closed", from: "Operations", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-016", age: 21, process: "Supplier or Rec-Insp", supplier: "Niagara Castings", product: "500143",
        po: "PO-44760", sales: "SO-10190", received: 15, defective: 3,
        defect: "Three bearing housings have cracks near the lubrication port.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 21, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 20, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 17, user: "engineering@firencr.com", action: "Section completed", from: "Engineering", to: "Procurement" },
        ],
    },
    {
        number: "2026-017", age: 18, process: "Supplier or Rec-Insp", supplier: "Welland Polymers", product: "600132",
        po: "PO-44795", sales: "SO-10200", received: 60, defective: 6,
        defect: "Six UHMW wear strips are under the specified thickness.", marked: 1, engineering: 0, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 18, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 16, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Operations" },
        ],
    },
    {
        number: "2026-018", age: 15, process: "WIP (Production Order)", supplier: null, product: "004512",
        po: "PRD-00925", sales: "SO-10241", received: 12, defective: 2,
        defect: "Two side plates were laser cut with the slot pattern mirrored.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 15, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 14, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 12, user: "engineering@firencr.com", action: "Updated", to: "Engineering" },
        ],
    },
    {
        number: "2026-019", age: 13, process: "Supplier or Rec-Insp", supplier: "Northern Steel Supply", product: "200132",
        po: "PO-44880", sales: "SO-10260", received: 25, defective: 4,
        defect: "Four steel plates have surface laminations and fail the ultrasonic check.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Closed",
        events: [
            { age: 13, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 12, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 9, user: "engineering@firencr.com", action: "Section completed", from: "Engineering", to: "Procurement" },
            { age: 6, user: "procurement@firencr.com", action: "Closed", from: "Procurement", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-020", age: 9, process: "Supplier or Rec-Insp", supplier: "Acme Fasteners", product: "400139",
        po: "PO-44930", sales: "SO-10295", received: 300, defective: 18,
        defect: "Eighteen lock nuts have stripped nylon inserts and do not hold torque.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 9, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 8, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 6, user: "engineering@firencr.com", action: "Section completed", from: "Engineering", to: "Procurement" },
        ],
    },
    {
        number: "2026-021", age: 7, process: "WIP (Production Order)", supplier: null, product: "007730",
        po: "PRD-00968", sales: "SO-10310", received: 10, defective: 1,
        defect: "One feeder hopper liner has a weld bead above the allowed height on the wear face.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 7, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 6, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
        ],
    },
    {
        number: "2026-022", age: 4, process: "Supplier or Rec-Insp", supplier: "Summit Fabrication", product: "003318",
        po: "PO-44975", sales: "SO-10338", received: 6, defective: 1,
        defect: "One chute assembly arrived with a bent discharge flange.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 4, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 3, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Engineering" },
        ],
    },
    {
        number: "2026-023", age: 3, process: "Supplier or Rec-Insp", supplier: "Westland Fasteners", product: "100245",
        po: "PO-44988", sales: "SO-10345", received: 200, defective: 10,
        defect: "Ten stainless hex nuts show rust spots and fail the salt-spray sample.", marked: 1, engineering: 0, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 3, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
        ],
    },
    {
        number: "2026-024", age: 1, process: "Supplier or Rec-Insp", supplier: "Acme Steel", product: "200269",
        po: "PO-45002", sales: "SO-10352", received: 50, defective: 5,
        defect: "Five angle iron lengths are twisted beyond the straightness tolerance.", marked: 1, engineering: 1, qualityUser: "quality@firencr.com", status: "Active",
        events: [
            { age: 1, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
        ],
    },
    {
        // Cancelled by an Administrator (B23): Closed with a cancel reason, the stage stays where it stopped
        number: "2026-025", age: 11, process: "Supplier or Rec-Insp", supplier: "Welland Polymers", product: "600132",
        po: "PO-44890", sales: "SO-10288", received: 60, defective: 4,
        defect: "Four UHMW wear strips are 3 mm under the ordered thickness.", marked: 1, engineering: 0, qualityUser: "quality@firencr.com", status: "Closed",
        cancelReason: CANCEL_REASON_025,
        events: [
            { age: 11, user: "quality@firencr.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 10, user: "quality@firencr.com", action: "Section completed", from: "Quality", to: "Operations" },
            { age: 9, user: "tumee@firencr.com", action: cancelledAction(CANCEL_REASON_025), from: "Operations", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
];

// == ENGINEERING SECTIONS, keyed by NCR number. Worked out from each NCR's history:
// == "Section completed" out of Engineering (or Closed straight from it) = a finished section that passes the submit rules
// == (steps for Repair/Rework, Updated Rev. when the drawing changes). An NCR still at Engineering only has a saved draft.
// == 2026-008, 013, 017 and 025 do not need Engineering, and 010, 012, 021 and 022 are waiting at Engineering with nothing started, so those have no row. daysAgo is when the engineer signed it.
const ENGINEER = "engineering@firencr.com";
const engineering = {
    "2026-001": { draft: true, disposition: "Rework", steps: "Re-drill the mounting holes to the drawing position and ream to size.", daysAgo: 18 },
    "2026-002": { disposition: "Repair", steps: "Grind out the incomplete weld, re-weld the lower return flange and inspect with dye penetrant.", customerNotify: 0, drawingUpdate: 0, originalRev: "C", daysAgo: 16 },
    "2026-003": { disposition: "Rework", steps: "Re-machine the keyway to the drawing width and depth, then check the fit with a gauge key.", customerNotify: 0, drawingUpdate: 1, originalRev: "B", updatedRev: "C", revisionDate: 15, daysAgo: 15 },
    "2026-004": { disposition: "Use As Is", customerNotify: 0, drawingUpdate: 0, originalRev: "A", daysAgo: 14 },
    "2026-005": { disposition: "Scrap", customerNotify: 1, drawingUpdate: 0, originalRev: "D", daysAgo: 12 },
    "2026-006": { draft: true, disposition: "Rework", steps: "Fit and weld the missing stiffener plate to the drawing.", daysAgo: 11 },
    "2026-007": { disposition: "Repair", steps: "Press the panels flat in the fixture and re-check flatness at the mating edge.", customerNotify: 0, drawingUpdate: 1, originalRev: "B", updatedRev: "C", revisionDate: 9, daysAgo: 9 },
    "2026-009": { disposition: "Scrap", customerNotify: 1, drawingUpdate: 1, originalRev: "E", updatedRev: "F", revisionDate: 5, daysAgo: 5 },
    "2026-011": { disposition: "Scrap", customerNotify: 1, drawingUpdate: 0, originalRev: "A", daysAgo: 2 },
    "2026-014": { disposition: "Scrap", customerNotify: 1, drawingUpdate: 0, originalRev: "B", daysAgo: 23 },
    "2026-015": { disposition: "Rework", steps: "Weld an extension strip to the lower lip and grind flush to the drawing length.", customerNotify: 0, drawingUpdate: 0, originalRev: "C", daysAgo: 21 },
    "2026-016": { disposition: "Scrap", customerNotify: 1, drawingUpdate: 0, originalRev: "A", daysAgo: 17 },
    "2026-018": { draft: true, disposition: "Scrap", daysAgo: 12 },
    "2026-019": { disposition: "Use As Is", customerNotify: 0, drawingUpdate: 0, originalRev: "A", daysAgo: 9 },
    "2026-020": { disposition: "Repair", steps: "Sort the lot, replace the failing lock nuts from stock and re-torque test a sample.", customerNotify: 0, drawingUpdate: 1, originalRev: "A", updatedRev: "B", revisionDate: 6, daysAgo: 6 },
};

// == HELPER FUNCTIONS == //


// == Helper Function to get ISO date used for the Requirement created_at and updated_at fields in the Database.
function dateDaysAgo(days, hour = 9, minute = 0) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - days);
    date.setUTCHours(hour, minute, 0, 0);
    return date.toISOString();
}

// == Helper Function to find id for the References for the NCR (table and column are fixed names from this file)
async function lookupId(run, table, column, value) {
    const rows = await run(`SELECT Id FROM ${table} WHERE ${column} = $1`, [value]);
    return rows[0].Id;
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

// == Seeds the database with Inital NCR Data. Safe to run twice: it skips when NCRs already exist
export async function seedDatabase() {
    await applySchema();

    // == if there are values return already seeded
    const count = (await query("SELECT COUNT(*)::int AS n FROM ncr"))[0].n;
    if (count > 0) {
        await seedAuth();
        console.log("Already seeded (groups and logins checked)");
        return;
    }

    // == Transaction to ensure if Insert Failure no Updates are confirmed to the Database
    await transaction(async (run) => {

        // == Below Insert all Supplier, User, Products into there Tables (Part of the Transaction to rollback if failure)
        for (const [name] of suppliers) {
            await run("INSERT INTO supplier (supName) VALUES ($1) ON CONFLICT DO NOTHING", [name]);
        }
        for (const product of products) {
            await run("INSERT INTO product (prodSAPNumber, prodDescription) VALUES ($1, $2) ON CONFLICT DO NOTHING", product);
        }
        for (const user of users) {
            await run("INSERT INTO app_user (usrFirstName, usrLastName, usrEmail, usrActive) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", user);
        }

        let isoDocumentId = (await run("SELECT Id FROM iso_document WHERE isoDocumentNo = $1 LIMIT 1", ["OPS-00011"]))[0]?.Id;
        if (!isoDocumentId) {
            isoDocumentId = (await run(`
                INSERT INTO iso_document (isoDocumentNo, isoTitle, isoAuthor, isoDocumentDate, isoApprovedBy, isoRevisionNo, isoRevisionDate)
                VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING Id
            `, ["OPS-00011", "Non-Conformance Report", "L. Nicholls", "2013-08-12", "L. Pentland, Operations Manager", "013", "2020-07-14"]))[0].Id;
        }

        const userId = (email) => lookupId(run, "app_user", "usrEmail", email);

        // == Inserts the NCRs and their histories into the database
        const idsByNumber = new Map();

        // == Builds the NCRS and there respecitve values for the Database. The createdAt and updatedAt values are generated based on the age of the NCR and its events.
        for (const ncr of ncrs) {
            const events = ncr.events;
            const createdAt = dateDaysAgo(ncr.age, 8, 30);
            const lastEvent = events[events.length - 1];
            const updatedAt = dateDaysAgo(lastEvent.age, 15, 45);
            const createdByUserId = await userId(ncr.qualityUser);
            const [{ Id: ncrId }] = await run(`
                INSERT INTO ncr (
                    ncrNumber, ncrIsoDocumentId, ncrProcessType, ncrSupplierId, ncrProductId,
                    ncrPOProductionNo, ncrSalesOrderNo, ncrQuantityReceived, ncrQuantityDefective,
                    ncrDefectDescription, ncrItemMarked, ncrEngineeringRequired, ncrQualityUserId,
                    ncrQualityDate, ncrStatus, ncrArchivedDate, ncrReplacementId,
                    ncrCreatedAt, ncrCreatedByUserId, ncrUpdatedAt, ncrUpdatedByUserId, ncrCancelReason
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NULL, NULL, $16, $17, $18, $19, $20)
                RETURNING Id
            `, [
                ncr.number,
                isoDocumentId,
                ncr.process,
                ncr.supplier ? await lookupId(run, "supplier", "supName", ncr.supplier) : null,
                await lookupId(run, "product", "prodSAPNumber", ncr.product),
                ncr.po,
                ncr.sales,
                ncr.received,
                ncr.defective,
                ncr.defect,
                ncr.marked,
                ncr.engineering,
                createdByUserId,
                createdAt.slice(0, 10),
                ncr.status,
                createdAt,
                createdByUserId,
                updatedAt,
                await userId(lastEvent.user),
                ncr.cancelReason ?? null,
            ]);
            idsByNumber.set(ncr.number, ncrId);

            // == Engineering section. A draft keeps only the fields the engineer had filled in, a finished one fills them all.
            const eng = engineering[ncr.number];
            if (eng) {
                const done = !eng.draft;
                const signed = dateDaysAgo(eng.daysAgo, 15, 0).slice(0, 10);
                await run(`
                    INSERT INTO ncr_engineering (
                        engNCRId, engDisposition, engDispositionSteps, engCustomerNotify, engDrawingUpdate,
                        engOriginalRev, engUpdatedRev, engRevisionDate, engEngineerUserId, engDate
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                `, [
                    ncrId,
                    eng.disposition ?? null,
                    eng.steps ?? null,
                    eng.customerNotify ?? null,
                    eng.drawingUpdate ?? null,
                    eng.originalRev ?? null,
                    eng.updatedRev ?? null,
                    eng.revisionDate != null ? dateDaysAgo(eng.revisionDate).slice(0, 10) : null,
                    done ? await userId(ENGINEER) : null,
                    done ? signed : null,
                ]);
            }

            for (const event of events) {
                await run(`
                    INSERT INTO ncr_history (
                        hstNCRId, hstUserId, hstAction, hstFromStage, hstToStage,
                        hstFromStatus, hstToStatus, hstTimestamp
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                `, [
                    ncrId,
                    await userId(event.user),
                    event.action,
                    event.from ?? null,
                    event.to ?? null,
                    event.fromStatus ?? null,
                    event.toStatus ?? null,
                    dateDaysAgo(event.age, 10 + events.indexOf(event), 0),
                ]);
            }
        }

        // == Updates the ncrReplacementId for the NCR 2026-011 to reference the replacement NCR 2026-012
        await run("UPDATE ncr SET ncrReplacementId = $1 WHERE ncrNumber = $2", [idsByNumber.get("2026-012"), "2026-011"]);
    });

    await seedAuth();
    console.log(`Seeded ${ncrs.length} NCRs, ${users.length} users and their history`);
}

await seedDatabase();
process.exit(0); // the connection pool would otherwise keep the script open
