-- =====================================================================
-- NCR (Non-Conformance Report) schema for SQLite
-- Conventions:
--   * INTEGER PRIMARY KEY AUTOINCREMENT for surrogate keys
--   * bit      -> INTEGER with CHECK (x IN (0,1))
--   * date     -> TEXT, ISO-8601 'YYYY-MM-DD'
--   * datetime -> TEXT, ISO-8601 'YYYY-MM-DD HH:MM:SS' (UTC)
--   * varchar/char/text -> TEXT (length enforced with CHECK where the ERD gives one)
--   * enumerations -> TEXT with CHECK (col IN (...))
--   * "User" is quoted because USER is a reserved word in many SQL dialects
--   * One-to-one stage tables use UNIQUE on their NCR foreign key
-- =====================================================================

PRAGMA foreign_keys = ON;


CREATE TABLE UserGroup (
    Id      INTEGER PRIMARY KEY AUTOINCREMENT,
    grpName TEXT NOT NULL UNIQUE
            CHECK (length(grpName) <= 30)
            CHECK (grpName IN ('Quality','Engineering','Operations','Procurement','Administrator'))
);

CREATE TABLE "User" (
    Id           INTEGER PRIMARY KEY AUTOINCREMENT,
    usrFirstName TEXT NOT NULL CHECK (length(usrFirstName) <= 50),
    usrLastName  TEXT NOT NULL CHECK (length(usrLastName) <= 50),
    usrEmail     TEXT NOT NULL UNIQUE CHECK (length(usrEmail) <= 100),
    usrActive    INTEGER NOT NULL DEFAULT 1 CHECK (usrActive IN (0,1))
);

CREATE TABLE UserGroupMember (
    ugmUserId  INTEGER NOT NULL,
    ugmGroupId INTEGER NOT NULL,
    PRIMARY KEY (ugmUserId, ugmGroupId),
    FOREIGN KEY (ugmUserId)  REFERENCES "User"(Id)    ON DELETE CASCADE,
    FOREIGN KEY (ugmGroupId) REFERENCES UserGroup(Id) ON DELETE CASCADE
) WITHOUT ROWID;

CREATE INDEX idx_ugm_group ON UserGroupMember(ugmGroupId);


CREATE TABLE Supplier (
    Id      INTEGER PRIMARY KEY AUTOINCREMENT,
    supName TEXT NOT NULL UNIQUE CHECK (length(supName) <= 100)
);

CREATE TABLE Product (
    Id              INTEGER PRIMARY KEY AUTOINCREMENT,
    prodSAPNumber   TEXT NOT NULL UNIQUE CHECK (length(prodSAPNumber) <= 30),
    prodDescription TEXT NOT NULL CHECK (length(prodDescription) <= 255)
);

CREATE TABLE IsoDocument (
    Id              INTEGER PRIMARY KEY AUTOINCREMENT,
    isoDocumentNo   TEXT NOT NULL CHECK (length(isoDocumentNo) <= 20),
    isoTitle        TEXT NOT NULL CHECK (length(isoTitle) <= 100),
    isoAuthor       TEXT NOT NULL CHECK (length(isoAuthor) <= 100),
    isoDocumentDate TEXT NOT NULL,
    isoApprovedBy   TEXT NOT NULL CHECK (length(isoApprovedBy) <= 100),
    isoRevisionNo   TEXT NOT NULL CHECK (length(isoRevisionNo) <= 10),
    isoRevisionDate TEXT NOT NULL
);

-- ---------------------------------------------------------------------
-- NCR (core)
-- ---------------------------------------------------------------------
CREATE TABLE NCR (
    Id                     INTEGER PRIMARY KEY AUTOINCREMENT,
    ncrNumber              TEXT NOT NULL UNIQUE CHECK (length(ncrNumber) = 8),
    ncrIsoDocumentId       INTEGER NOT NULL,
    ncrProcessType         TEXT NOT NULL
                           CHECK (ncrProcessType IN ('Supplier or Rec-Insp','WIP')),
    ncrSupplierId          INTEGER,                      -- nullable (not used for WIP)
    ncrProductId           INTEGER NOT NULL,
    ncrPOProductionNo      TEXT NOT NULL CHECK (length(ncrPOProductionNo) <= 30),
    ncrSalesOrderNo        TEXT NOT NULL CHECK (length(ncrSalesOrderNo) <= 30),
    ncrQuantityReceived    INTEGER NOT NULL CHECK (ncrQuantityReceived >= 0),
    ncrQuantityDefective   INTEGER NOT NULL CHECK (ncrQuantityDefective >= 0),
    ncrDefectDescription   TEXT NOT NULL,
    ncrItemMarked          INTEGER NOT NULL DEFAULT 0 CHECK (ncrItemMarked IN (0,1)),
    ncrEngineeringRequired INTEGER NOT NULL DEFAULT 0 CHECK (ncrEngineeringRequired IN (0,1)),
    ncrQualityUserId       INTEGER NOT NULL,
    ncrQualityDate         TEXT NOT NULL,
    ncrStatus              TEXT NOT NULL DEFAULT 'Active'
                           CHECK (ncrStatus IN ('Active','Closed')),
    ncrArchivedDate        TEXT,
    CHECK (ncrQuantityDefective <= ncrQuantityReceived),
    FOREIGN KEY (ncrIsoDocumentId) REFERENCES IsoDocument(Id),
    FOREIGN KEY (ncrSupplierId)    REFERENCES Supplier(Id),
    FOREIGN KEY (ncrProductId)     REFERENCES Product(Id),
    FOREIGN KEY (ncrQualityUserId) REFERENCES "User"(Id)
);

CREATE INDEX idx_ncr_iso       ON NCR(ncrIsoDocumentId);
CREATE INDEX idx_ncr_supplier  ON NCR(ncrSupplierId);
CREATE INDEX idx_ncr_product   ON NCR(ncrProductId);
CREATE INDEX idx_ncr_quality   ON NCR(ncrQualityUserId);
CREATE INDEX idx_ncr_status    ON NCR(ncrStatus);

-- ---------------------------------------------------------------------
-- Stage tables (one row per NCR)
-- ---------------------------------------------------------------------
CREATE TABLE NCREngineering (
    Id                   INTEGER PRIMARY KEY AUTOINCREMENT,
    engNCRId             INTEGER NOT NULL UNIQUE,
    engDisposition       TEXT CHECK (engDisposition IN ('Use As Is','Repair','Rework','Scrap')),
    engDispositionSteps  TEXT,
    engCustomerNotify    INTEGER CHECK (engCustomerNotify IN (0,1)),
    engDrawingUpdate     INTEGER CHECK (engDrawingUpdate IN (0,1)),
    engOriginalRev       TEXT CHECK (length(engOriginalRev) <= 20),
    engUpdatedRev        TEXT CHECK (length(engUpdatedRev) <= 20),
    engRevisionDate      TEXT,
    engEngineerUserId    INTEGER,
    engDate              TEXT,
    FOREIGN KEY (engNCRId)          REFERENCES NCR(Id)    ON DELETE CASCADE,
    FOREIGN KEY (engEngineerUserId) REFERENCES "User"(Id)
);

CREATE INDEX idx_eng_engineer ON NCREngineering(engEngineerUserId);

CREATE TABLE NCROperations (
    Id                     INTEGER PRIMARY KEY AUTOINCREMENT,
    opsNCRId               INTEGER NOT NULL UNIQUE,
    opsPreliminaryDecision TEXT CHECK (opsPreliminaryDecision IN (
                               'Return to Supplier',
                               'Rework In-House',
                               'Scrap in House',
                               'Defer for HBC Engineering Review')),
    opsNotes               TEXT,
    opsCARRaised           INTEGER CHECK (opsCARRaised IN (0,1)),
    opsCARNumber           TEXT CHECK (length(opsCARNumber) <= 30),
    opsFollowUpRequired    INTEGER CHECK (opsFollowUpRequired IN (0,1)),
    opsFollowUpType        TEXT CHECK (length(opsFollowUpType) <= 100),
    opsFollowUpDate        TEXT,
    opsManagerUserId       INTEGER,
    opsDate                TEXT,
    FOREIGN KEY (opsNCRId)         REFERENCES NCR(Id)    ON DELETE CASCADE,
    FOREIGN KEY (opsManagerUserId) REFERENCES "User"(Id)
);

CREATE INDEX idx_ops_manager ON NCROperations(opsManagerUserId);

CREATE TABLE NCRProcurement (
    Id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    prcNCRId           INTEGER NOT NULL UNIQUE,
    prcReturnRequested INTEGER CHECK (prcReturnRequested IN (0,1)),
    prcRMANumber       TEXT CHECK (length(prcRMANumber) <= 50),
    prcCarrierInfo     TEXT CHECK (length(prcCarrierInfo) <= 255),
    prcCarrierAccountNo TEXT CHECK (length(prcCarrierAccountNo) <= 50),
    prcDisposeOnSite   INTEGER CHECK (prcDisposeOnSite IN (0,1)),
    prcReplacementDate TEXT,
    prcSapReturnDone   INTEGER CHECK (prcSapReturnDone IN (0,1)),
    prcCreditExpected  INTEGER CHECK (prcCreditExpected IN (0,1)),
    prcBillSupplier    INTEGER CHECK (prcBillSupplier IN (0,1)),
    prcBuyerUserId     INTEGER,
    prcDate            TEXT,
    FOREIGN KEY (prcNCRId)       REFERENCES NCR(Id)    ON DELETE CASCADE,
    FOREIGN KEY (prcBuyerUserId) REFERENCES "User"(Id)
);

CREATE INDEX idx_prc_buyer ON NCRProcurement(prcBuyerUserId);

CREATE TABLE NCRClosure (
    Id                   INTEGER PRIMARY KEY AUTOINCREMENT,
    clsNCRId             INTEGER NOT NULL UNIQUE,
    clsReInspectAcceptable INTEGER CHECK (clsReInspectAcceptable IN (0,1)),
    clsNewNCRId          INTEGER UNIQUE,                 -- follow-up NCR raised if re-inspection fails
    clsInspectorUserId   INTEGER,
    clsInspectDate       TEXT,
    clsClosedByUserId    INTEGER,
    clsClosedDate        TEXT,
    CHECK (clsNewNCRId IS NULL OR clsNewNCRId <> clsNCRId),
    FOREIGN KEY (clsNCRId)           REFERENCES NCR(Id)    ON DELETE CASCADE,
    FOREIGN KEY (clsNewNCRId)        REFERENCES NCR(Id),
    FOREIGN KEY (clsInspectorUserId) REFERENCES "User"(Id),
    FOREIGN KEY (clsClosedByUserId)  REFERENCES "User"(Id)
);

CREATE INDEX idx_cls_inspector ON NCRClosure(clsInspectorUserId);
CREATE INDEX idx_cls_closedby  ON NCRClosure(clsClosedByUserId);


CREATE TABLE Attachment (
    Id               INTEGER PRIMARY KEY AUTOINCREMENT,
    attNCRId         INTEGER NOT NULL,
    attType          TEXT NOT NULL CHECK (attType IN ('Picture','Video Link','Document')),
    attFileName      TEXT CHECK (length(attFileName) <= 255),
    attLocation      TEXT NOT NULL CHECK (length(attLocation) <= 500),
    attDescription   TEXT CHECK (length(attDescription) <= 255),
    attUploadedByUserId INTEGER NOT NULL,
    attUploadedDate  TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (attNCRId)            REFERENCES NCR(Id) ON DELETE CASCADE,
    FOREIGN KEY (attUploadedByUserId) REFERENCES "User"(Id)
);

CREATE INDEX idx_att_ncr      ON Attachment(attNCRId);
CREATE INDEX idx_att_uploader ON Attachment(attUploadedByUserId);

CREATE TABLE NCRHistory (
    Id            INTEGER PRIMARY KEY AUTOINCREMENT,
    hstNCRId      INTEGER NOT NULL,
    hstUserId     INTEGER NOT NULL,
    hstAction     TEXT NOT NULL CHECK (length(hstAction) <= 50),
    hstFromStage  TEXT CHECK (hstFromStage IN ('Quality','Engineering','Operations','Procurement','Quality Close-out')),
    hstToStage    TEXT CHECK (hstToStage   IN ('Quality','Engineering','Operations','Procurement','Quality Close-out')),
    hstFromStatus TEXT CHECK (hstFromStatus IN ('Active','Closed')),
    hstToStatus   TEXT CHECK (hstToStatus   IN ('Active','Closed')),
    hstTimestamp  TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (hstNCRId)  REFERENCES NCR(Id) ON DELETE CASCADE,
    FOREIGN KEY (hstUserId) REFERENCES "User"(Id)
);

CREATE INDEX idx_hst_ncr  ON NCRHistory(hstNCRId, hstTimestamp);
CREATE INDEX idx_hst_user ON NCRHistory(hstUserId);

CREATE TABLE NCRReport (
    Id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    rptNCRId           INTEGER NOT NULL,
    rptType            TEXT NOT NULL CHECK (rptType IN ('Full Report','Supplier Report')),
    rptFileLocation    TEXT CHECK (length(rptFileLocation) <= 500),
    rptGeneratedByUserId INTEGER NOT NULL,
    rptGeneratedDate   TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (rptNCRId)            REFERENCES NCR(Id) ON DELETE CASCADE,
    FOREIGN KEY (rptGeneratedByUserId) REFERENCES "User"(Id)
);

CREATE INDEX idx_rpt_ncr  ON NCRReport(rptNCRId);
CREATE INDEX idx_rpt_user ON NCRReport(rptGeneratedByUserId);


INSERT INTO UserGroup (grpName) VALUES
    ('Quality'), ('Engineering'), ('Operations'), ('Procurement'), ('Administrator');