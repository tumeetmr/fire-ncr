import { db } from "./index.js";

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

// == NCR TEMPLATES
const ncrs = [
    {
        number: "2026-001", age: 22, process: "Supplier or Rec-Insp", supplier: "Northern Castings", product: "004512",
        po: "PO-44702", sales: "SO-10184", received: 30, defective: 3,
        defect: "Three side plates have mounting holes drilled outside the drawing tolerance.", marked: 1, engineering: 1, qualityUser: "sam.lee@example.com", status: "Active",
        events: [
            { age: 22, user: "sam.lee@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 21, user: "sam.lee@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 18, user: "priya.shah@example.com", action: "Disposition started", to: "Engineering" },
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
            { age: 11, user: "priya.shah@example.com", action: "Rework disposition recorded", to: "Engineering" },
        ],
    },
    {
        number: "2026-007", age: 12, process: "Supplier or Rec-Insp", supplier: "Summit Fabrication", product: "007730",
        po: "PO-44901", sales: "SO-10271", received: 18, defective: 2,
        defect: "Two liner panels are bowed and exceed the flatness tolerance at the mating edge.", marked: 1, engineering: 1, qualityUser: "alex.morgan@example.com", status: "Closed",
        events: [
            { age: 12, user: "alex.morgan@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 11, user: "alex.morgan@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 9, user: "priya.shah@example.com", action: "Section completed", from: "Engineering", to: "Operations" },
            { age: 6, user: "marcus.cole@example.com", action: "Closed", from: "Operations", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-008", age: 10, process: "Supplier or Rec-Insp", supplier: "Acme Steel", product: "004512",
        po: "PO-44922", sales: "SO-10288", received: 20, defective: 2,
        defect: "Protective coating is chipped on two plates; drawing and dimensions remain conforming.", marked: 1, engineering: 0, qualityUser: "sam.lee@example.com", status: "Closed",
        events: [
            { age: 10, user: "sam.lee@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 9, user: "sam.lee@example.com", action: "Containment completed", to: "Quality" },
            { age: 7, user: "marcus.cole@example.com", action: "Closed", from: "Quality", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-009", age: 8, process: "Supplier or Rec-Insp", supplier: "Northern Castings", product: "009105",
        po: "PO-44940", sales: "SO-10302", received: 32, defective: 3,
        defect: "Three brackets have casting porosity visible at the machined bearing face.", marked: 1, engineering: 1, qualityUser: "alex.morgan@example.com", status: "Closed",
        events: [
            { age: 8, user: "alex.morgan@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 7, user: "alex.morgan@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 5, user: "priya.shah@example.com", action: "Section completed", from: "Engineering", to: "Procurement" },
            { age: 3, user: "dana.reed@example.com", action: "Closed", from: "Procurement", to: "Quality Close-out", fromStatus: "Active", toStatus: "Closed" },
        ],
    },
    {
        number: "2026-010", age: 6, process: "WIP (Production Order)", supplier: null, product: "006420",
        po: "PRD-00983", sales: "SO-10320", received: 10, defective: 1,
        defect: "A manifold block port was tapped off-axis during in-house machining.", marked: 1, engineering: 1, qualityUser: "sam.lee@example.com", status: "Active",
        events: [
            { age: 6, user: "sam.lee@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 5, user: "sam.lee@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 3, user: "priya.shah@example.com", action: "Repair assessment started", to: "Engineering" },
        ],
    },
    {
        number: "2026-011", age: 5, process: "Supplier or Rec-Insp", supplier: "Precision Components", product: "001284",
        po: "PO-44966", sales: "SO-10331", received: 14, defective: 2,
        defect: "Two shafts have excessive runout at the coupling end and cannot be corrected to tolerance.", marked: 1, engineering: 1, qualityUser: "alex.morgan@example.com", status: "Closed", replacement: "2026-012",
        events: [
            { age: 5, user: "alex.morgan@example.com", action: "Created", to: "Quality", toStatus: "Active" },
            { age: 4, user: "alex.morgan@example.com", action: "Section completed", from: "Quality", to: "Engineering" },
            { age: 2, user: "priya.shah@example.com", action: "Replacement NCR raised", to: "Engineering" },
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
            { age: 0, user: "priya.shah@example.com", action: "Replacement review started", to: "Engineering" },
        ],
    },
];

// == HELPER FUNCTIONS == //


// == Helper Function to get ISO date used for the Requirement created_at and updated_at fields in the Database.
function dateDaysAgo(days, hour = 9, minute = 0) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - days);
    date.setUTCHours(hour, minute, 0, 0);
    return date.toISOString();
}

// == Helper Function to find id for the References for the NCR
function lookupId(table, column, value) {
    return db.prepare(`SELECT Id FROM ${table} WHERE ${column} = ?`).get(value).Id;
}


// == END OF HELPERS == //


// == Seeds the database with Inital NCR Data 
export function seedDatabase() {
    // == if there are values return already seeded
    const count = db.prepare("SELECT COUNT(*) AS n FROM ncr").get().n;
    if (count > 0) {
        console.log("Already seeded");
        return;
    }

    // == Transaction to ensure if Insert Failure no Updates are confirmed to the Database
    db.transaction(() => {

        // == Below Insert all Supplier, User, Products into there Tables (Part of the Transaction to rollback if failure)
        const insertSupplier = db.prepare("INSERT OR IGNORE INTO supplier (supName) VALUES (?)");
        suppliers.forEach(([name]) => insertSupplier.run(name));

        const insertProduct = db.prepare("INSERT OR IGNORE INTO product (prodSAPNumber, prodDescription) VALUES (?, ?)");
        products.forEach((product) => insertProduct.run(...product));

        const insertUser = db.prepare("INSERT OR IGNORE INTO app_user (usrFirstName, usrLastName, usrEmail, usrActive) VALUES (?, ?, ?, ?)");
        users.forEach((user) => insertUser.run(...user));

        let isoDocumentId = db.prepare("SELECT Id FROM iso_document WHERE isoDocumentNo = ? LIMIT 1").get("OPS-00011")?.Id;
        if (!isoDocumentId) {
            const result = db.prepare(`
                INSERT INTO iso_document (isoDocumentNo, isoTitle, isoAuthor, isoDocumentDate, isoApprovedBy, isoRevisionNo, isoRevisionDate)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `).run("OPS-00011", "Non-Conformance Report", "L. Nicholls", "2013-08-12", "L. Pentland, Operations Manager", "013", "2020-07-14");
            isoDocumentId = result.lastInsertRowid;
        }

        const userId = (email) => lookupId("app_user", "usrEmail", email);

        // == Inserts the NCRs and their histories into the database
        const insertNcr = db.prepare(`
            INSERT INTO ncr (
                ncrNumber, ncrIsoDocumentId, ncrProcessType, ncrSupplierId, ncrProductId,
                ncrPOProductionNo, ncrSalesOrderNo, ncrQuantityReceived, ncrQuantityDefective,
                ncrDefectDescription, ncrItemMarked, ncrEngineeringRequired, ncrQualityUserId,
                ncrQualityDate, ncrStatus, ncrArchivedDate, ncrReplacementId,
                ncrCreatedAt, ncrCreatedByUserId, ncrUpdatedAt, ncrUpdatedByUserId
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?)
        `);
        const insertHistory = db.prepare(`
            INSERT INTO ncr_history (
                hstNCRId, hstUserId, hstAction, hstFromStage, hstToStage,
                hstFromStatus, hstToStatus, hstTimestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);
        const idsByNumber = new Map();

        // == Builds the NCRS and there respecitve values for the Database. The createdAt and updatedAt values are generated based on the age of the NCR and its events.
        ncrs.forEach((ncr) => {
            const events = ncr.events;
            const createdAt = dateDaysAgo(ncr.age, 8, 30);
            const lastEvent = events[events.length - 1];
            const updatedAt = dateDaysAgo(lastEvent.age, 15, 45);
            const createdByUserId = userId(ncr.qualityUser);
            const result = insertNcr.run(
                ncr.number,
                isoDocumentId,
                ncr.process,
                ncr.supplier ? lookupId("supplier", "supName", ncr.supplier) : null,
                lookupId("product", "prodSAPNumber", ncr.product),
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
                userId(lastEvent.user),
            );
            idsByNumber.set(ncr.number, result.lastInsertRowid);

            events.forEach((event) => {
                insertHistory.run(
                    result.lastInsertRowid,
                    userId(event.user),
                    event.action,
                    event.from ?? null,
                    event.to ?? null,
                    event.fromStatus ?? null,
                    event.toStatus ?? null,
                    dateDaysAgo(event.age, 10 + events.indexOf(event), 0),
                );
            });
        });

        // == Updates the ncrReplacementId for the NCR 2026-011 to reference the replacement NCR 2026-012
        const replacementNcrId = idsByNumber.get("2026-012");
        db.prepare("UPDATE ncr SET ncrReplacementId = ? WHERE ncrNumber = ?")
            .run(replacementNcrId, "2026-011");
    })();

    console.log("Seeded 12 NCRs and their history");
}

seedDatabase();
