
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
    usrPasswordHash VARCHAR(255),
    -- 1 while the user signs in with a temporary password from an Administrator (P3-6)
    usrMustChangePassword SMALLINT NOT NULL DEFAULT 0 CHECK (usrMustChangePassword IN (0, 1))
);

-- Databases made before login existed need the column added (a no-op when it is there)
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS usrPasswordHash VARCHAR(255);
-- Databases made before the Users page (P3-6) need the column added (a no-op when it is there)
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS usrMustChangePassword SMALLINT NOT NULL DEFAULT 0 CHECK (usrMustChangePassword IN (0, 1));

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
    -- The quality columns below are only empty while ncrIsDraft = 1 (a saved draft); submitting Quality checks them all
    ncrProcessType TEXT CHECK (
        ncrProcessType IN ('Supplier or Rec-Insp', 'WIP (Production Order)')
    ),
    ncrSupplierId INTEGER,
    ncrProductId INTEGER,
    ncrPOProductionNo VARCHAR(30),
    ncrSalesOrderNo VARCHAR(30),
    ncrQuantityReceived INTEGER CHECK (ncrQuantityReceived >= 1),
    ncrQuantityDefective INTEGER CHECK (
        ncrQuantityDefective >= 1 AND ncrQuantityDefective <= ncrQuantityReceived
    ),
    ncrDefectDescription TEXT,
    ncrItemMarked SMALLINT CHECK (ncrItemMarked IN (0, 1)),
    ncrEngineeringRequired SMALLINT NOT NULL CHECK (ncrEngineeringRequired IN (0, 1)),
    ncrQualityUserId INTEGER,
    ncrQualityDate DATE,
    ncrStatus TEXT NOT NULL DEFAULT 'Active' CHECK (ncrStatus IN ('Active', 'Closed')),
    -- Set when an Administrator cancels the NCR (B23). A cancelled NCR is Closed with this reason;
    -- "Cancelled" is a label the server works out, not a third status (see docs/data-model.md)
    ncrCancelReason VARCHAR(500),
    -- 1 = saved as a draft and Quality not submitted yet. Not a third status (see docs/data-model.md)
    ncrIsDraft SMALLINT NOT NULL DEFAULT 0 CHECK (ncrIsDraft IN (0, 1)),
    ncrArchivedDate TIMESTAMPTZ,
    ncrReplacementId INTEGER,
    ncrCreatedAt TIMESTAMPTZ NOT NULL,
    ncrCreatedByUserId INTEGER NOT NULL,
    ncrUpdatedAt TIMESTAMPTZ NOT NULL,
    ncrUpdatedByUserId INTEGER NOT NULL,
    CONSTRAINT ncr_cancel_only_when_closed CHECK (ncrCancelReason IS NULL OR ncrStatus = 'Closed'),
    CONSTRAINT ncr_supplier_matches_process CHECK (
        ncrIsDraft = 1
        OR (ncrProcessType = 'WIP (Production Order)' AND ncrSupplierId IS NULL)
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

-- Databases made before server drafts (B19) need these changes (each is a no-op when already done)
ALTER TABLE ncr ADD COLUMN IF NOT EXISTS ncrIsDraft SMALLINT NOT NULL DEFAULT 0 CHECK (ncrIsDraft IN (0, 1));
ALTER TABLE ncr ALTER COLUMN ncrProcessType DROP NOT NULL;
ALTER TABLE ncr ALTER COLUMN ncrProductId DROP NOT NULL;
ALTER TABLE ncr ALTER COLUMN ncrPOProductionNo DROP NOT NULL;
ALTER TABLE ncr ALTER COLUMN ncrSalesOrderNo DROP NOT NULL;
ALTER TABLE ncr ALTER COLUMN ncrQuantityReceived DROP NOT NULL;
ALTER TABLE ncr ALTER COLUMN ncrQuantityDefective DROP NOT NULL;
ALTER TABLE ncr ALTER COLUMN ncrDefectDescription DROP NOT NULL;
ALTER TABLE ncr ALTER COLUMN ncrItemMarked DROP NOT NULL;
ALTER TABLE ncr ALTER COLUMN ncrQualityUserId DROP NOT NULL;
ALTER TABLE ncr ALTER COLUMN ncrQualityDate DROP NOT NULL;

-- Databases made before the Cancelled label (B23) need the column and its check (no-ops when already done)
ALTER TABLE ncr ADD COLUMN IF NOT EXISTS ncrCancelReason VARCHAR(500);
ALTER TABLE ncr DROP CONSTRAINT IF EXISTS ncr_cancel_only_when_closed;
ALTER TABLE ncr ADD CONSTRAINT ncr_cancel_only_when_closed CHECK (ncrCancelReason IS NULL OR ncrStatus = 'Closed');

-- The old supplier/process check had no name and no draft exception: swap it for the named one
DO $$
DECLARE old_name text;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'ncr'::regclass AND conname = 'ncr_supplier_matches_process') THEN
        FOR old_name IN
            SELECT conname FROM pg_constraint
            WHERE conrelid = 'ncr'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%ncrsupplierid IS NULL%'
        LOOP
            EXECUTE format('ALTER TABLE ncr DROP CONSTRAINT %I', old_name);
        END LOOP;
        ALTER TABLE ncr ADD CONSTRAINT ncr_supplier_matches_process CHECK (
            ncrIsDraft = 1
            OR (ncrProcessType = 'WIP (Production Order)' AND ncrSupplierId IS NULL)
            OR (ncrProcessType = 'Supplier or Rec-Insp' AND ncrSupplierId IS NOT NULL)
        );
    END IF;
END $$;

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

-- Section 3 of the paper form, Purchasing (P3-1). At most one row per NCR: an optional section
-- gets its own table, like ncr_engineering. Every column is empty until saved: a draft keeps only
-- what was filled in, and submitting checks the required ones (see docs/data-model.md, NCRPurchasing).
-- Completing this section hands the NCR to Quality for close-out (ncr_closeout).
CREATE TABLE IF NOT EXISTS ncr_purchasing (
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    purNCRId INTEGER UNIQUE NOT NULL,
    -- Purchasing decision
    purDecision TEXT CHECK (
        purDecision IN ('Return to Supplier (rework / replacement)', 'Rework In-House', 'Scrap in House', 'Defer for HBC Engineering Review')
    ),
    purCARRaised SMALLINT CHECK (purCARRaised IN (0, 1)),
    purCARNumber VARCHAR(30),
    purFollowUpRequired SMALLINT CHECK (purFollowUpRequired IN (0, 1)),
    purFollowUpType VARCHAR(100),
    purFollowUpDate DATE,
    -- Supplier return (supplier NCRs only; a WIP NCR has no supplier)
    purReturnRequested SMALLINT CHECK (purReturnRequested IN (0, 1)),
    purRMANumber VARCHAR(50),
    purCarrierName VARCHAR(100),
    purCarrierAccountNo VARCHAR(50),
    purDisposeOnSite SMALLINT CHECK (purDisposeOnSite IN (0, 1)),
    purReplacementDate DATE,
    purSapReturnDone SMALLINT CHECK (purSapReturnDone IN (0, 1)),
    purCreditExpected SMALLINT CHECK (purCreditExpected IN (0, 1)),
    purBillSupplier SMALLINT CHECK (purBillSupplier IN (0, 1)),
    -- Sign-off
    purManagerUserId INTEGER,
    purDate DATE,
    FOREIGN KEY (purNCRId) REFERENCES ncr(Id),
    FOREIGN KEY (purManagerUserId) REFERENCES app_user(Id)
);

-- Quality close-out (P3-12, #535): Quality re-inspects the parts, signs off and closes the NCR.
-- One row per NCR, like ncr_purchasing; every column is empty until saved (see docs/data-model.md, NCRCloseout).
-- cloReinspectAcceptable 0 closes the NCR and opens a new one for Quality.
CREATE TABLE IF NOT EXISTS ncr_closeout (
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cloNCRId INTEGER UNIQUE NOT NULL,
    cloReinspectAcceptable SMALLINT CHECK (cloReinspectAcceptable IN (0, 1)),
    cloInspectorUserId INTEGER,
    cloInspectDate DATE,
    FOREIGN KEY (cloNCRId) REFERENCES ncr(Id),
    FOREIGN KEY (cloInspectorUserId) REFERENCES app_user(Id)
);

-- Databases made before P3-12 kept the re-inspection in ncr_purchasing. Copy any saved values into
-- ncr_closeout, then drop the old columns (a no-op once they are gone).
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_name = 'ncr_purchasing' AND column_name = 'purreinspectacceptable') THEN
        EXECUTE 'INSERT INTO ncr_closeout (cloNCRId, cloReinspectAcceptable, cloInspectorUserId, cloInspectDate)
                 SELECT purNCRId, purReinspectAcceptable, purInspectorUserId, purInspectDate FROM ncr_purchasing
                 WHERE purReinspectAcceptable IS NOT NULL OR purInspectorUserId IS NOT NULL OR purInspectDate IS NOT NULL
                 ON CONFLICT (cloNCRId) DO NOTHING';
        ALTER TABLE ncr_purchasing DROP COLUMN purReinspectAcceptable;
        ALTER TABLE ncr_purchasing DROP COLUMN purInspectorUserId;
        ALTER TABLE ncr_purchasing DROP COLUMN purInspectDate;
    END IF;
END $$;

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

-- A notice shown in the app (the bell). It goes to a group, not one person. One read flag per
-- notice (notReadAt) is enough for the prototype.
CREATE TABLE IF NOT EXISTS notification (
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    notNCRId INTEGER NOT NULL,
    notGroupId INTEGER NOT NULL,
    notType TEXT NOT NULL CHECK (notType IN ('Section ready', 'Sent back', 'Closed')),
    notMessage VARCHAR(255) NOT NULL,
    notCreatedByUserId INTEGER NOT NULL,
    notCreatedAt TIMESTAMPTZ NOT NULL,
    notReadAt TIMESTAMPTZ,
    FOREIGN KEY (notNCRId) REFERENCES ncr(Id),
    FOREIGN KEY (notGroupId) REFERENCES user_group(Id),
    FOREIGN KEY (notCreatedByUserId) REFERENCES app_user(Id)
);
CREATE INDEX IF NOT EXISTS notification_group_created ON notification (notGroupId, notCreatedAt);

-- P3-1: one Purchasing section replaced the Procurement stage. Old history rows move to the new name
-- (a no-op once done): Procurement is Purchasing (stage "Operations"). The hstFromStage / hstToStage
-- CHECKs still allow the old name so this can run on any database.
-- P3-12 made Quality Close-out a real stage again, so its history rows are no longer rewritten.
-- NCRs that Purchasing closed before P3-12 keep their history (a "Section completed" out of Operations
-- with no hstToStage); the API counts those as closed out (CLOSEOUT_COMPLETE_SQL in ncr-repo.js).
UPDATE ncr_history SET hstToStage = 'Operations' WHERE hstToStage = 'Procurement';
UPDATE ncr_history SET hstFromStage = 'Operations' WHERE hstFromStage = 'Procurement';

-- P3-7: every email the app sends, sent or failed (server/lib/email.js). Written after the save is
-- committed, so a failed email never undoes an NCR. emlNotificationId is empty for an email that is
-- not about a notice (a new account). emlTo is who it was meant for, even when EMAIL_REDIRECT_TO sent
-- it somewhere else. emlPreviewUrl is the Ethereal link when there is one.
CREATE TABLE IF NOT EXISTS email_log (
    Id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    emlNotificationId INTEGER,
    emlTo VARCHAR(100) NOT NULL,
    emlSubject VARCHAR(255) NOT NULL,
    emlStatus TEXT NOT NULL CHECK (emlStatus IN ('sent', 'failed')),
    emlPreviewUrl VARCHAR(500),
    emlError VARCHAR(500),
    emlCreatedAt TIMESTAMPTZ NOT NULL,
    FOREIGN KEY (emlNotificationId) REFERENCES notification(Id)
);
CREATE INDEX IF NOT EXISTS email_log_created ON email_log (emlCreatedAt);
