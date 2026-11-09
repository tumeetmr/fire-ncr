
CREATE TABLE IF NOT EXISTS supplier (
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supName VARCHAR(100) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS product (
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    prodSAPNumber VARCHAR(30) UNIQUE NOT NULL,
    prodDescription VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS app_user (
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usrFirstName VARCHAR(50) NOT NULL,
    usrLastName VARCHAR(50) NOT NULL,
    usrEmail VARCHAR(100) UNIQUE NOT NULL,
    usrActive SMALLINT NOT NULL CHECK (usrActive IN (0, 1)),
    usrPasswordHash VARCHAR(255)
);

-- Databases made before login existed need the column added (a no-op when it is there)
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS usrPasswordHash VARCHAR(255);

-- The unique constraint on usrEmail cares about capital letters; this one does not
CREATE UNIQUE INDEX IF NOT EXISTS app_user_email_lower ON app_user (lower(usrEmail));

CREATE TABLE IF NOT EXISTS user_group (
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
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
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    isoDocumentNo VARCHAR(20) NOT NULL,
    isoTitle VARCHAR(100) NOT NULL,
    isoAuthor VARCHAR(100) NOT NULL,
    isoDocumentDate DATE NOT NULL,
    isoApprovedBy VARCHAR(100) NOT NULL,
    isoRevisionNo VARCHAR(10) NOT NULL,
    isoRevisionDate DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS ncr (
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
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
    ncrItemMarked SMALLINT NOT NULL CHECK (ncrItemMarked IN (0, 1)),
    ncrEngineeringRequired SMALLINT NOT NULL CHECK (ncrEngineeringRequired IN (0, 1)),
    ncrQualityUserId INTEGER NOT NULL,
    ncrQualityDate DATE NOT NULL,
    ncrStatus TEXT NOT NULL DEFAULT 'Active' CHECK (ncrStatus IN ('Active', 'Closed')),
    ncrArchivedDate TIMESTAMPTZ,
    ncrReplacementId INTEGER,
    ncrCreatedAt TIMESTAMPTZ NOT NULL,
    ncrCreatedByUserId INTEGER NOT NULL,
    ncrUpdatedAt TIMESTAMPTZ NOT NULL,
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
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    engNCRId INTEGER UNIQUE NOT NULL,
    engDisposition TEXT CHECK (
        engDisposition IN ('Use As Is', 'Repair', 'Rework', 'Scrap')
    ),
    engDispositionSteps TEXT,
    engCustomerNotify SMALLINT CHECK (engCustomerNotify IN (0, 1)),
    engDrawingUpdate SMALLINT CHECK (engDrawingUpdate IN (0, 1)),
    engOriginalRev VARCHAR(20),
    engUpdatedRev VARCHAR(20),
    engRevisionDate DATE,
    engEngineerUserId INTEGER,
    engDate DATE,
    FOREIGN KEY (engNCRId) REFERENCES ncr(Id),
    FOREIGN KEY (engEngineerUserId) REFERENCES app_user(Id)
);

CREATE TABLE IF NOT EXISTS ncr_history (
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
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
    hstTimestamp TIMESTAMPTZ NOT NULL,
    FOREIGN KEY (hstNCRId) REFERENCES ncr(Id),
    FOREIGN KEY (hstUserId) REFERENCES app_user(Id)
);

-- One row per signed-in browser. Only a hash of the cookie token is stored.
CREATE TABLE IF NOT EXISTS user_session (
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sesUserId INTEGER NOT NULL,
    sesTokenHash CHAR(64) UNIQUE NOT NULL,
    sesCreatedAt TIMESTAMPTZ NOT NULL,
    sesExpiresAt TIMESTAMPTZ NOT NULL,
    FOREIGN KEY (sesUserId) REFERENCES app_user(Id)
);

-- One row per failed sign-in, so "5 tries in 15 minutes" is counted in the database
-- (Vercel can run each request on a different instance, so memory would not work).
CREATE TABLE IF NOT EXISTS login_attempt (
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    lgaEmail VARCHAR(100) NOT NULL,
    lgaAt TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS login_attempt_email_at ON login_attempt (lgaEmail, lgaAt);

-- Pictures and documents for an NCR (many per NCR). The file is in Vercel Blob under a path
-- the server makes up (ncr-<id>/<random>.<ext>); attLocation is its URL. attFileName is only
-- the name the user's file had, for showing; it is never used as a path.
CREATE TABLE IF NOT EXISTS ncr_attachment (
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    attNCRId INTEGER NOT NULL,
    attType TEXT NOT NULL CHECK (attType IN ('Picture', 'Video Link', 'Document')),
    attFileName VARCHAR(255),
    attLocation VARCHAR(500) NOT NULL,
    attDescription VARCHAR(255),
    attUploadedByUserId INTEGER NOT NULL,
    attUploadedDate TIMESTAMPTZ NOT NULL,
    FOREIGN KEY (attNCRId) REFERENCES ncr(Id),
    FOREIGN KEY (attUploadedByUserId) REFERENCES app_user(Id)
);
CREATE INDEX IF NOT EXISTS ncr_attachment_ncr ON ncr_attachment (attNCRId);
