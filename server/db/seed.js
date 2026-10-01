import { db } from "./index.js";


// == SEED DATA FOR SUPPLIER, PRODUCT, USERS == //

const suppliers = [
    "Acme Fasteners",
    "Northern Steel Supply",
    "Lakeshore Coatings",
    "Bot & Nut Co.",
    "Niagara Castings",
    "Welland Polymers"
]

const products = [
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
]

const users = [
    ["Sam", "Lee", "sam.lee@example.com", 1],
    ["Priya", "Shah", "priya.shah@example.com", 1],
    ["Marcus", "Cole", "marcus.cole@example.com", 1],
    ["Kayden", "Foreman", "Kayden.F@FireNCR.com", 0],
    ["Tumenbayar", "Enkhbat", "Tummee.E@FireNCR.com", 1],
    ["Nathan", "chirone", "Nathan.C@FireNCR.com", 0],
    ["Nomuun", "lastname", "Nommun.L@FireNCR.com", 0],
    ["Jack", "Torrence", "Jack.T@FireNCR.com", 1]
]

const DefectDesc = [
    { prodSAPNumber: "100146", description: "Thread pitch out of tolerance; bolts fail go/no-go gauge check." },
    { prodSAPNumber: "100146", description: "Flange face cracked at the bolt head-to-flange transition." },
    { prodSAPNumber: "100245", description: "Visible surface rust spotting, indicating wrong alloy or contamination." },
    { prodSAPNumber: "100245", description: "Internal threads damaged; nuts will not start on a mating bolt." },
    { prodSAPNumber: "200132", description: "Plate thickness below minimum specification on one edge." },
    { prodSAPNumber: "200132", description: "Excessive mill scale and surface pitting, unsuitable for coating." },
    { prodSAPNumber: "200269", description: "Legs not square; angle measured outside tolerance, causing twist along the length." },
    { prodSAPNumber: "200269", description: "Cut length short of the ordered dimension." },
    { prodSAPNumber: "300154", description: "Batch shows orange peel texture after cure." },
    { prodSAPNumber: "300154", description: "Color mismatch against approved sample panel." },
    { prodSAPNumber: "300201", description: "Primer failed adhesion test (cross-hatch peel)." },
    { prodSAPNumber: "300201", description: "Container contents partially gelled and past usable pot life." },
    { prodSAPNumber: "400139", description: "Nylon insert missing or deformed, so no prevailing torque." },
    { prodSAPNumber: "400139", description: "Nut height undersized; thread engagement insufficient." },
    { prodSAPNumber: "400276", description: "Washers fail to reach the specified free height." },
    { prodSAPNumber: "400276", description: "Ends not properly squared; sharp burrs on the cut edges." },
    { prodSAPNumber: "500143", description: "Porosity found in the bearing bore after machining." },
    { prodSAPNumber: "500143", description: "Bore diameter oversize; bearing seat out of tolerance." },
    { prodSAPNumber: "600132", description: "Warping along the length; strips are not flat on the mounting face." },
    { prodSAPNumber: "600132", description: "Wrong strip width; does not fit the specified channel." },
]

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


// == SEED DATA Structure for NCR == //
class NCR {
    constructor({
        Id = null,
        ncrNumber = "",
        ncrIsoDocumentId = null,
        ncrProcessType = "",
        ncrSupplierId = null,
        ncrProductId = null,
        ncrPOProductionNo = "",
        ncrSalesOrderNo = "",
        ncrQuantityReceived = 0,
        ncrQuantityDefective = 0,
        ncrDefectDescription = "",
        ncrItemMarked = false,
        ncrEngineeringRequired = false,
        ncrQualityUserId = null,
        ncrQualityDate = null,
        ncrStatus = "Active",
        ncrArchivedDate = null,
        ncrCreatedAt = null,
        ncrCreatedByUserId = null,
        ncrUpdatedAt = null,
        ncrUpdatedByUserId = null,
    } = {}) {
        this.Id = Id;
        this.ncrNumber = ncrNumber;
        this.ncrIsoDocumentId = ncrIsoDocumentId;
        this.ncrProcessType = ncrProcessType;
        this.ncrSupplierId = ncrSupplierId;
        this.ncrProductId = ncrProductId;
        this.ncrPOProductionNo = ncrPOProductionNo;
        this.ncrSalesOrderNo = ncrSalesOrderNo;
        this.ncrQuantityReceived = ncrQuantityReceived;
        this.ncrQuantityDefective = ncrQuantityDefective;
        this.ncrDefectDescription = ncrDefectDescription;
        this.ncrItemMarked = ncrItemMarked;
        this.ncrEngineeringRequired = ncrEngineeringRequired;
        this.ncrQualityUserId = ncrQualityUserId;
        this.ncrQualityDate = ncrQualityDate;
        this.ncrStatus = ncrStatus;
        this.ncrArchivedDate = ncrArchivedDate;
        this.ncrCreatedAt = ncrCreatedAt;
        this.ncrCreatedByUserId = ncrCreatedByUserId;
        this.ncrUpdatedAt = ncrUpdatedAt;
        this.ncrUpdatedByUserId = ncrUpdatedByUserId;
    }
}

// == Build List of 12 NCR Objects with their respective values == //
function BuildNCRS(){
    let ncrs = new Map();

     // == Small random helpers (kept local so the function stays self-contained)
    const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
    const randItem = (arr) => arr[Math.floor(Math.random() * arr.length)];
    // == Only active users can be the Quality user (usrActive = 1)
    const activeUsers = users.filter((user) => user[3] === 1);
    // == FK to the ISO document, looked up once
    const isoDocumentId = lookupId("iso_document", "isoDocumentNo", "OPS-00011");
    for (let i = 0; i < 12; i += 1) {
        // == Random picks, resolved to real Ids from the tables with lookupId
        const isSupplierNCR = Math.random() < 0.7;
        const processType = isSupplierNCR ? "Supplier or Rec-Insp" : "WIP (Production Order)";
        const supplierId = isSupplierNCR ? lookupId("supplier", "supName", randItem(suppliers)) : null; // schema CHECK: NULL for WIP, NOT NULL for Supplier
        const product = randItem(products);                       // ["100146", "Grade 8 flange bolts"]
        const productId = lookupId("product", "prodSAPNumber", product[0]);
        const defect = randItem(DefectDesc.filter((d) => d.prodSAPNumber === product[0])).description;
        const qualityUserId = lookupId("app_user", "usrEmail", randItem(activeUsers)[2]);
        // == Quantities: received >= 1, 1 <= defective <= received
        const quantityReceived = randInt(1, 40);
        const quantityDefective = randInt(1, Math.min(quantityReceived, 10));

        // == Dates: updated is always on or after created
        const createdDaysAgo = randInt(1, 30);
        const updatedDaysAgo = randInt(0, createdDaysAgo - 1);
        const createdAt = dateDaysAgo(createdDaysAgo, randInt(8, 17), randInt(0, 59));
        const updatedAt = dateDaysAgo(updatedDaysAgo, 18, randInt(0, 59));

        ncrs.set(i + 1, new NCR({
            ncrNumber: `2026-${String(i + 1).padStart(3, "0")}`, // CHAR(8) UNIQUE
            ncrIsoDocumentId: isoDocumentId,
            ncrProcessType: processType,
            ncrSupplierId: supplierId,
            ncrProductId: productId,
            ncrPOProductionNo: `PO-${randInt(10000, 99999)}`,
            ncrSalesOrderNo: `SO-${randInt(10000, 99999)}`,
            ncrQuantityReceived: quantityReceived,
            ncrQuantityDefective: quantityDefective,
            ncrDefectDescription: defect,
            ncrItemMarked: Math.random() < 0.8 ? 1 : 0,          // BIT -> 1/0 (SQLite drivers reject booleans)
            ncrEngineeringRequired: Math.random() < 0.75 ? 1 : 0,
            ncrQualityUserId: qualityUserId,
            ncrQualityDate: createdAt.slice(0, 10),
            ncrStatus: Math.random() < 0.7 ? "Active" : "Closed",
            ncrArchivedDate: null,
            ncrCreatedAt: createdAt,
            ncrCreatedByUserId: qualityUserId,
            ncrUpdatedAt: updatedAt,
            ncrUpdatedByUserId: qualityUserId,
        }));
    }
    return ncrs;
}


// == Seed the Database (Fill Tables) == //
function BuildTables(){
    // == if there are values return already seeded
    const count = db.prepare("SELECT COUNT(*) AS n FROM ncr").get().n;
    if (count > 0) {
        console.log("Already seeded");
        return;
    }

    // == Place in Transation to Ensure all or nothing
    db.transaction(()=>{
        // == Suppliers
        const insertSupplier = db.prepare("INSERT OR IGNORE INTO supplier (supName) VALUES (?)");
        suppliers.forEach((name) => insertSupplier.run(name));

        // == Products
        const insertProduct = db.prepare("INSERT OR IGNORE INTO product (prodSAPNumber, prodDescription) VALUES (?, ?)");
        products.forEach(([sapNumber, description]) => insertProduct.run(sapNumber, description));

        // == Users
        const insertUser = db.prepare("INSERT OR IGNORE INTO app_user (usrFirstName, usrLastName, usrEmail, usrActive) VALUES (?, ?, ?, ?)");
        users.forEach(([first, last, email, active]) => insertUser.run(first, last, email, active));

        // == ISO document (must exist before BuildNCRS looks it up)
        const existingIso = db.prepare("SELECT Id FROM iso_document WHERE isoDocumentNo = ? LIMIT 1").get("OPS-00011");
        if (!existingIso) {
            db.prepare(`
                INSERT INTO iso_document (isoDocumentNo, isoTitle, isoAuthor, isoDocumentDate, isoApprovedBy, isoRevisionNo, isoRevisionDate)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `).run("OPS-00011", "Non-Conformance Report", "L. Nicholls", "2013-08-12", "L. Pentland, Operations Manager", "013", "2020-07-14");
        }

        // == NCRs: build the objects (lookups need the rows above), then insert each one
        const ncrs = BuildNCRS();

        const insertNcr = db.prepare(`
            INSERT INTO ncr (
                ncrNumber, ncrIsoDocumentId, ncrProcessType, ncrSupplierId, ncrProductId,
                ncrPOProductionNo, ncrSalesOrderNo, ncrQuantityReceived, ncrQuantityDefective,
                ncrDefectDescription, ncrItemMarked, ncrEngineeringRequired, ncrQualityUserId,
                ncrQualityDate, ncrStatus, ncrArchivedDate, ncrCreatedAt, ncrCreatedByUserId,
                ncrUpdatedAt, ncrUpdatedByUserId
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        ncrs.forEach((ncr) => {
            insertNcr.run(
                ncr.ncrNumber,
                ncr.ncrIsoDocumentId,
                ncr.ncrProcessType,
                ncr.ncrSupplierId,
                ncr.ncrProductId,
                ncr.ncrPOProductionNo,
                ncr.ncrSalesOrderNo,
                ncr.ncrQuantityReceived,
                ncr.ncrQuantityDefective,
                ncr.ncrDefectDescription,
                ncr.ncrItemMarked,
                ncr.ncrEngineeringRequired,
                ncr.ncrQualityUserId,
                ncr.ncrQualityDate,
                ncr.ncrStatus,
                ncr.ncrArchivedDate,
                ncr.ncrCreatedAt,
                ncr.ncrCreatedByUserId,
                ncr.ncrUpdatedAt,
                ncr.ncrUpdatedByUserId,
            );
        });

    })(); // <-- runs the transaction
    console.log("Seeded suppliers, products, users and 12 NCRs");
}




BuildTables();