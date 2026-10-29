
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS supplier (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    supName VARCHAR(100) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS product (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    prodSAPNumber VARCHAR(30) UNIQUE NOT NULL,
    prodDescription VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS app_user (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    usrFirstName VARCHAR(50) NOT NULL,
    usrLastName VARCHAR(50) NOT NULL,
    usrEmail VARCHAR(100) UNIQUE NOT NULL,
    usrActive BIT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_group (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    grpName VARCHAR(30) UNIQUE NOT NULL CHECK (
        grpName IN ('Quality', 'Engineering', 'Operations', 'Procurement', 'Administrator')
    )
);

CREATE TABLE IF NOT EXISTS user_group_member (
    ugmUserId INTEGER NOT NULL,
    ugmGroupId INTEGER NOT NULL,
    PRIMARY KEY (ugmUserId, ugmGroupId),
    FOREIGN KEY (ugmUserId) REFERENCES app_user(Id),
    FOREIGN KEY (ugmGroupId) REFERENCES user_group(Id)
);

CREATE TABLE IF NOT EXISTS iso_document (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    isoDocumentNo VARCHAR(20) NOT NULL,
    isoTitle VARCHAR(100) NOT NULL,
    isoAuthor VARCHAR(100) NOT NULL,
    isoDocumentDate DATE NOT NULL,
    isoApprovedBy VARCHAR(100) NOT NULL,
    isoRevisionNo VARCHAR(10) NOT NULL,
    isoRevisionDate DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS ncr (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    ncrNumber CHAR(8) UNIQUE NOT NULL,
    ncrIsoDocumentId INTEGER NOT NULL,
    ncrProcessType TEXT NOT NULL CHECK (
        ncrProcessType IN ('Supplier or Rec-Insp', 'WIP (Production Order)')
    ),
    ncrSupplierId INTEGER,
    ncrProductId INTEGER NOT NULL,
    ncrPOProductionNo VARCHAR(30) NOT NULL,
    ncrSalesOrderNo VARCHAR(30) NOT NULL,
    ncrQuantityReceived INTEGER NOT NULL CHECK (ncrQuantityReceived >= 1),
    ncrQuantityDefective INTEGER NOT NULL CHECK (
        ncrQuantityDefective >= 1 AND ncrQuantityDefective <= ncrQuantityReceived
    ),
    ncrDefectDescription TEXT NOT NULL,
    ncrItemMarked BIT NOT NULL,
    ncrEngineeringRequired BIT NOT NULL,
    ncrQualityUserId INTEGER NOT NULL,
    ncrQualityDate DATE NOT NULL,
    ncrStatus TEXT NOT NULL DEFAULT 'Active' CHECK (ncrStatus IN ('Active', 'Closed')),
    ncrArchivedDate DATETIME,
    ncrReplacementId INTEGER,
    ncrCreatedAt DATETIME NOT NULL,
    ncrCreatedByUserId INTEGER NOT NULL,
    ncrUpdatedAt DATETIME NOT NULL,
    ncrUpdatedByUserId INTEGER NOT NULL,
    CHECK (
        (ncrProcessType = 'WIP (Production Order)' AND ncrSupplierId IS NULL)
        OR (ncrProcessType = 'Supplier or Rec-Insp' AND ncrSupplierId IS NOT NULL)
    ),
    FOREIGN KEY (ncrIsoDocumentId) REFERENCES iso_document(Id),
    FOREIGN KEY (ncrSupplierId) REFERENCES supplier(Id),
    FOREIGN KEY (ncrProductId) REFERENCES product(Id),
    FOREIGN KEY (ncrQualityUserId) REFERENCES app_user(Id),
    FOREIGN KEY (ncrCreatedByUserId) REFERENCES app_user(Id),
    FOREIGN KEY (ncrUpdatedByUserId) REFERENCES app_user(Id),
    FOREIGN KEY (ncrReplacementId) REFERENCES ncr(Id)
);

CREATE TABLE IF NOT EXISTS ncr_engineering (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    engNCRId INTEGER UNIQUE NOT NULL,
    engDisposition TEXT CHECK (
        engDisposition IN ('Use As Is', 'Repair', 'Rework', 'Scrap')
    ),
    engDispositionSteps TEXT,
    engCustomerNotify BIT,
    engDrawingUpdate BIT,
    engOriginalRev VARCHAR(20),
    engUpdatedRev VARCHAR(20),
    engRevisionDate DATE,
    engEngineerUserId INTEGER,
    engDate DATE,
    FOREIGN KEY (engNCRId) REFERENCES ncr(Id),
    FOREIGN KEY (engEngineerUserId) REFERENCES app_user(Id)
);

CREATE TABLE IF NOT EXISTS ncr_history (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    hstNCRId INTEGER NOT NULL,
    hstUserId INTEGER NOT NULL,
    hstAction VARCHAR(50) NOT NULL,
    hstFromStage TEXT CHECK (
        hstFromStage IS NULL OR
        hstFromStage IN ('Quality', 'Engineering', 'Operations', 'Procurement', 'Quality Close-out')
    ),
    hstToStage TEXT CHECK (
        hstToStage IS NULL OR
        hstToStage IN ('Quality', 'Engineering', 'Operations', 'Procurement', 'Quality Close-out')
    ),
    hstFromStatus TEXT CHECK (hstFromStatus IS NULL OR hstFromStatus IN ('Active', 'Closed')),
    hstToStatus TEXT CHECK (hstToStatus IS NULL OR hstToStatus IN ('Active', 'Closed')),
    hstTimestamp DATETIME NOT NULL,
    FOREIGN KEY (hstNCRId) REFERENCES ncr(Id),
    FOREIGN KEY (hstUserId) REFERENCES app_user(Id)
);