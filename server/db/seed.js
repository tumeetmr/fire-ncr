import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { query, transaction } from "./index.js";
import { hashPassword } from "../lib/password.js";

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

// == USERS
const users = [
    ["Sam", "Lee", "sam.lee@example.com", 1],
    ["Priya", "Shah", "priya.shah@example.com", 1],
    ["Marcus", "Cole", "marcus.cole@example.com", 1],
    ["Dana", "Reed", "dana.reed@example.com", 1],
    ["Alex", "Morgan", "alex.morgan@example.com", 1],
    ["Kayden", "Foreman", "Kayden.F@FireNCR.com", 0],
    ["Tumenbayar", "Enkhbat", "Tummee.E@FireNCR.com", 1],
    ["Nathan", "chirone", "Nathan.C@FireNCR.com", 0],
    ["Nomuun", "lastname", "Nommun.L@FireNCR.com", 0],
    ["Jack", "Torrence", "Jack.T@FireNCR.com", 1],
];

// == GROUPS (roles). Which seeded user is in which group; the others are in no group.
const groups = ["Quality", "Engineering", "Operations", "Procurement", "Administrator"];
const memberships = [
    ["sam.lee@example.com", "Quality"],
    ["priya.shah@example.com", "Engineering"],
    ["marcus.cole@example.com", "Operations"],
    ["dana.reed@example.com", "Procurement"],
    ["alex.morgan@example.com", "Quality"],
    ["Tummee.E@FireNCR.com", "Administrator"],
];

// == LOGINS (issue #438). These users can sign in with the development password written in
// == docs/how-we-work.md. The other seeded users have no password, so they cannot sign in.
const DEV_PASSWORD = "Ncr-Dev-2026!";
const loginEmails = ["sam.lee@example.com", "priya.shah@example.com", "Tummee.E@FireNCR.com"];

// == NCR TEMPLATES
const ncrs = [
    {
        number: "2026-001", age: 22, process: "Supplier or Rec-Insp", supplier: "Northern Castings", product: "004512",
        po: "PO-44702", sales: "SO-10184", received: 30, defective: 3,
        defect: "Three side plates have mounting holes drilled outside the drawing tolerance.", marked: 1, engineering: 1, qualityUser: "sam.lee@example.com", status: "Active",
        events: [
            { age: 22, user: "sam.lee@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 21, user: "sam.lee@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 18, user: "priya.shah@example.com", action: "Updated", to: "Engineering" },
        ],
    },
    {
        number: "2026-002", age: 20, process: "WIP (Production Order)", supplier: null, product: "007730",
        po: "PRD-00902", sales: "SO-10208", received: 16, defective: 2,
        defect: "Two hopper liners show an incomplete weld along the lower return flange.", marked: 1, engineering: 1, qualityUser: "sam.lee@example.com", status: "Closed",
        events: [
            { age: 20, user: "sam.lee@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 19, user: "sam.lee@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 16, user: "priya.shah@example.com", action: "Section completed", from: "Engineering", to: "Operations" },
            { age: 13, user: "marcus.cole@example.com", action: "Closed", from: "Operations", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-003", age: 19, process: "Supplier or Rec-Insp", supplier: "Acme Steel", product: "001284",
        po: "PO-44810", sales: "SO-10214", received: 12, defective: 1,
        defect: "Drive shaft keyway is undersize and the key will not seat correctly.", marked: 1, engineering: 1, qualityUser: "alex.morgan@example.com", status: "Closed",
        events: [
            { age: 19, user: "alex.morgan@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 18, user: "alex.morgan@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 15, user: "priya.shah@example.com", action: "Section completed", from: "Engineering", to: "Operations" },
            { age: 12, user: "marcus.cole@example.com", action: "Closed", from: "Operations", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-004", age: 17, process: "Supplier or Rec-Insp", supplier: "Precision Components", product: "009105",
        po: "PO-44834", sales: "SO-10228", received: 24, defective: 4,
        defect: "Four mounting brackets have burrs around the machined bolt holes.", marked: 1, engineering: 1, qualityUser: "sam.lee@example.com", status: "Closed",
        events: [
            { age: 17, user: "sam.lee@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 16, user: "sam.lee@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 14, user: "priya.shah@example.com", action: "Section completed", from: "Engineering", to: "Operations" },
            { age: 10, user: "marcus.cole@example.com", action: "Closed", from: "Operations", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-005", age: 16, process: "Supplier or Rec-Insp", supplier: "Westland Fasteners", product: "006420",
        po: "PO-44849", sales: "SO-10236", received: 100, defective: 8,
        defect: "Eight M12 ports have damaged threads and cannot achieve the specified engagement.", marked: 1, engineering: 1, qualityUser: "alex.morgan@example.com", status: "Closed",
        events: [
            { age: 16, user: "alex.morgan@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 15, user: "alex.morgan@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 12, user: "priya.shah@example.com", action: "Section completed", from: "Engineering", to: "Procurement" },
            { age: 8, user: "dana.reed@example.com", action: "Closed", from: "Procurement", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-006", age: 14, process: "WIP (Production Order)", supplier: null, product: "003318",
        po: "PRD-00944", sales: "SO-10255", received: 6, defective: 1,
        defect: "One discharge chute assembly is missing the specified stiffener plate.", marked: 1, engineering: 1, qualityUser: "sam.lee@example.com", status: "Active",
        events: [
            { age: 14, user: "sam.lee@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 13, user: "sam.lee@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 11, user: "priya.shah@example.com", action: "Updated", to: "Engineering" },
        ],
    },
    {
        number: "2026-007", age: 12, process: "Supplier or Rec-Insp", supplier: "Summit Fabrication", product: "007730",
        po: "PO-44901", sales: "SO-10271", received: 18, defective: 2,
        defect: "Two liner panels are bowed and exceed the flatness tolerance at the mating edge.", marked: 1, engineering: 1, qualityUser: "alex.morgan@example.com", status: "Active",
        events: [
            { age: 12, user: "alex.morgan@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 11, user: "alex.morgan@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 9, user: "priya.shah@example.com", action: "Section completed", from: "Engineering", to: "Operations" },
        ],
    },
    {
        number: "2026-008", age: 10, process: "Supplier or Rec-Insp", supplier: "Acme Steel", product: "004512",
        po: "PO-44922", sales: "SO-10288", received: 20, defective: 2,
        defect: "Protective coating is chipped on two plates; drawing and dimensions remain conforming.", marked: 1, engineering: 0, qualityUser: "sam.lee@example.com", status: "Active",
        events: [
            { age: 10, user: "sam.lee@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 9, user: "sam.lee@example.com", action: "Updated", to: "Quality" },
            { age: 7, user: "sam.lee@example.com", action: "Section completed", from: "Quality", to: "Operations" },
        ],
    },
    {
        number: "2026-009", age: 8, process: "Supplier or Rec-Insp", supplier: "Northern Castings", product: "009105",
        po: "PO-44940", sales: "SO-10302", received: 32, defective: 3,
        defect: "Three brackets have casting porosity visible at the machined bearing face.", marked: 1, engineering: 1, qualityUser: "alex.morgan@example.com", status: "Active",
        events: [
            { age: 8, user: "alex.morgan@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 7, user: "alex.morgan@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 5, user: "priya.shah@example.com", action: "Section completed", from: "Engineering", to: "Procurement" },
        ],
    },
    {
        number: "2026-010", age: 6, process: "WIP (Production Order)", supplier: null, product: "006420",
        po: "PRD-00983", sales: "SO-10320", received: 10, defective: 1,
        defect: "A manifold block port was tapped off-axis during in-house machining.", marked: 1, engineering: 1, qualityUser: "sam.lee@example.com", status: "Active",
        events: [
            { age: 6, user: "sam.lee@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 5, user: "sam.lee@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
        ],
    },
    {
        number: "2026-011", age: 5, process: "Supplier or Rec-Insp", supplier: "Precision Components", product: "001284",
        po: "PO-44966", sales: "SO-10331", received: 14, defective: 2,
        defect: "Two shafts have excessive runout at the coupling end and cannot be corrected to tolerance.", marked: 1, engineering: 1, qualityUser: "alex.morgan@example.com", status: "Closed", replacement: "2026-012",
        events: [
            { age: 5, user: "alex.morgan@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 4, user: "alex.morgan@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 2, user: "priya.shah@example.com", action: "Updated", to: "Engineering" },
            { age: 1, user: "sam.lee@example.com", action: "Closed", from: "Engineering", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-012", age: 2, process: "Supplier or Rec-Insp", supplier: "Precision Components", product: "001284",
        po: "PO-44966-R", sales: "SO-10331", received: 12, defective: 2,
        defect: "Replacement report for the two nonconforming drive shafts on PO-44966.", marked: 1, engineering: 1, qualityUser: "sam.lee@example.com", status: "Active",
        events: [
            { age: 2, user: "sam.lee@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 1, user: "sam.lee@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
        ],
    },
];

// == ENGINEERING SECTIONS, keyed by NCR number. Worked out from each NCR's history:
// == "Section completed" out of Engineering (or Closed straight from it) = a finished section that passes the submit rules
// == (steps for Repair/Rework, Updated Rev. when the drawing changes). An NCR still at Engineering only has a saved draft.
// == 2026-008 does not need Engineering, and 2026-010 and 2026-012 are waiting at Engineering with nothing started, so those have no row. daysAgo is when the engineer signed it.
const ENGINEER = "priya.shah@example.com";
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
                    ncrCreatedAt, ncrCreatedByUserId, ncrUpdatedAt, ncrUpdatedByUserId
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NULL, NULL, $16, $17, $18, $19)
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
    console.log("Seeded 12 NCRs and their history");
}

await seedDatabase();
process.exit(0); // the connection pool would otherwise keep the script open
