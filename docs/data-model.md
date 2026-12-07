# Data model — whole application

This is the contract for what an NCR is made of. Every other task reads this
file. The Prototype 2 brief asks for *all fields, tables, and relationships for
the entire application*, so every table is described here, including the ones
that are built in Prototype 3. The **Built in** line under each table says when
it gets code. If you think something here is wrong, say so in the group chat **before**
you write code against it.

**Sources**

- The corrected ERD from Presentation 1 (below). Table and column names here
  are copied from it exactly.
- `CrossFire NCR NonConforming Report.xlsx`, page 1 (form OPS-00011, rev 013).
  Yellow cell = required, blue cell = optional (legend is top right of page 1).
- `CrossfireNCR.docx` (the client's process description and Q&A answers).

![ERD — tables and relationships](images/erd-tables-only.png)

Full ERD with every column: [images/erd-with-columns.png](images/erd-with-columns.png)

**How to read the tables**

- **Type** is the SQL type from the ERD: `int`, `varchar(n)` (text up to *n*
  characters), `char(n)` (exactly *n* characters), `text` (long text), `bit`
  (`0` / `1`; stored in Postgres as `SMALLINT` with a `CHECK` of 0 or 1, so the
  API still returns numbers), `date` (`YYYY-MM-DD`), `datetime` (date and time;
  stored as `TIMESTAMPTZ`, returned as `2026-01-31T09:00:00.000Z`), or `enum`
  (one of a fixed list — the list is in [Enumerations](#enumerations)).
- **Required?** — *Yes* means the database column is `NOT NULL` (NN on the
  ERD). *No* means it may be empty. Where a column may be empty in the database
  but the **form** says it is required before that section is finished, the
  Notes say *"Form: required to complete"*. The app checks that, not the
  database.
- **PK** = primary key, **FK** = foreign key (points at another table),
  **Unique** = no two rows may have the same value.
- Form references like `AC5` are the Excel cell, so you can check the source.

**Task name → ERD name**

The issue calls the tables by short names. This is what each one is called in
the ERD and in our code:

| Issue name | ERD / code name |
|---|---|
| ncr | `NCR` |
| ncr_engineering | `NCREngineering` |
| ncr_purchasing | `NCRPurchasing` |
| supplier | `Supplier` |
| product | `Product` |
| app_user | `User` (+ `UserGroup`, `UserGroupMember` for roles, `UserSession` for login) |
| ncr_history | `NCRHistory` |

`IsoDocument`, `UserGroup` and `UserGroupMember` are also in Prototype 1,
because `NCR` and `User` point at them.

---

## NCR

**Built in:** Prototype 1.

The main record. One row per NCR. Holds the Quality Representative's part of the
form (section 1/ on page 1) plus the audit columns.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. Internal id — users never see it. |
| ncrNumber | char(8) | Yes | Unique. Form "NCR No." (`AC5`, yellow). Format `YYYY-NNN`, e.g. `2026-001`: year, then a 3-digit number that restarts each year. |
| ncrIsoDocumentId | int | Yes | FK → `IsoDocument.Id`. Which version of form OPS-00011 this NCR was made on. |
| ncrProcessType | enum `ncr_process_type` | Yes (not while a draft) | Form "Identify Process Applicable" (rows 6–7, yellow). `Supplier or Rec-Insp` or `WIP (Production Order)`. |
| ncrSupplierId | int | No | FK → `Supplier.Id`. Form "Supplier Name" (`M7`, yellow). Empty for WIP — see rule 1. |
| ncrProductId | int | Yes (not while a draft) | FK → `Product.Id`. Form "Description of Item (including SAP No.)" (`B9`, yellow). |
| ncrPOProductionNo | varchar(30) | Yes (not while a draft) | Form "PO or Prod. No." (`AC6`, yellow). Typed in by hand. Text, not a number, because it can have letters or leading zeros. |
| ncrSalesOrderNo | varchar(30) | Yes (not while a draft) | Form "Sales Order No." (`AC7`, yellow). Typed in by hand (client confirmed it is not a list). |
| ncrQuantityReceived | int | Yes (not while a draft) | Form "Quantity Received" (`AF8`, yellow). 1 or more. |
| ncrQuantityDefective | int | Yes (not while a draft) | Form "Quantity Defective" (`AF9`, yellow). 1 or more, and not more than `ncrQuantityReceived`. |
| ncrDefectDescription | text | Yes (not while a draft) | Form "Description of Defect" (`B11`, yellow). |
| ncrItemMarked | bit | Yes (not while a draft) | Form "Item marked Nonconforming" Yes / No (row 15, yellow). |
| ncrEngineeringRequired | bit | Yes | **Not on the Excel form** — the client asked for it in the Q&A. Quality ticks it to say whether Engineering needs to disposition this NCR. Default `1`. |
| ncrQualityUserId | int | Yes (not while a draft) | FK → `User.Id`. Form "Quality Representative's Name" (`U16`, yellow). |
| ncrQualityDate | date | Yes (not while a draft) | Form "Date" next to the Quality Rep's name (`AE16`, yellow). |
| ncrStatus | enum `ncr_status` | Yes | `Active` or `Closed`. Default `Active`. See rule 2. |
| ncrIsDraft | bit | Yes | `1` while the NCR is a saved draft (Quality not submitted yet), else `0`. Default `0`. Set on draft create, cleared when Quality is submitted. A draft is still `Active` at the `Quality` stage: this is how "draft" works without a third status. See rule 6. |
| ncrArchivedDate | datetime | No | Set when the NCR is compressed and archived (client: every 5 years). Empty until then. |
| ncrReplacementId | int | No | FK → `NCR.Id`. When a closed NCR is replaced, points to the new NCR. |
| ncrCancelReason | varchar(500) | No | Set when an Administrator cancels the NCR (`POST /api/ncrs/:id/cancel`, #478). Only allowed while `ncrStatus` is `Closed` (check `ncr_cancel_only_when_closed`). Empty for every other NCR. See rule 7. |
| ncrCreatedAt | datetime | Yes | **Audit — missing from the ERD, see below.** Set by the server on insert. Never changes. |
| ncrCreatedByUserId | int | Yes | **Audit — missing from the ERD.** FK → `User.Id`. Who created the NCR. |
| ncrUpdatedAt | datetime | Yes | **Audit — missing from the ERD.** Set by the server on every save. Equals `ncrCreatedAt` on insert. |
| ncrUpdatedByUserId | int | Yes | **Audit — missing from the ERD.** FK → `User.Id`. Who saved it last. |

> ⚠️ **The ERD needs updating.** The marking rubric asks for `created_at`,
> `created_by`, `updated_at`, `updated_by` and `status` on the NCR. The ERD only
> has `ncrStatus`. The four audit columns above must be added to the `NCR` box
> on the ERD before Presentation 2.

---

## NCREngineering

**Built in:** Prototype 2 (the server endpoints already exist; the screens are Prototype 2 work).

Engineering's part of the form (section 2/ on page 1). At most one row per NCR.
Never created when `NCR.ncrEngineeringRequired` is `0`.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| engNCRId | int | Yes | FK → `NCR.Id`. Unique (one engineering section per NCR). |
| engDisposition | enum `eng_disposition` | No | Form "Review by CF Engineering" (row 18, yellow). `Use As Is`, `Repair`, `Rework` or `Scrap`. *Form: required to complete.* |
| engDispositionSteps | text | No | Form "Disposition" free text (`B22`, yellow): sequence of work steps when `Repair` or `Rework` is chosen. *Form: required to complete.* |
| engCustomerNotify | bit | No | Form "Does Customer require notification of NCR" Yes / No (row 19, blue). |
| engDrawingUpdate | bit | No | Form "Does the drawing require updating" Yes / No (row 26, blue). |
| engOriginalRev | varchar(20) | No | Form "Original Rev. Number" (`J27`, unshaded). Text because revisions can be letters, e.g. `B`. |
| engUpdatedRev | varchar(20) | No | Form "Updated Rev. Number" (`T27`, blue). Fill in when `engDrawingUpdate` is `1`. |
| engRevisionDate | date | No | Form "Revision Date" (`T28`, blue). |
| engEngineerUserId | int | No | FK → `User.Id`. Form "Name of Engineer" / "Engineering" sign-off (`T29`, yellow). *Form: required to complete.* |
| engDate | date | No | Form "Date" next to the Engineering sign-off (`AD29`, yellow). *Form: required to complete.* |

---

## Supplier

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| supName | varchar(100) | Yes | Unique. Shown in the "Supplier Name" dropdown and used in the PDF file name `YYYY-NNN Supplier Name`. |

---

## Product

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| prodSAPNumber | varchar(30) | Yes | Unique. The SAP number from "Description of Item (including SAP No.)". Text because it may have leading zeros. |
| prodDescription | varchar(255) | Yes | Item description, e.g. `Vibrating screen side plate`. |

---

## User

Everyone who logs in. (The issue calls this `app_user`.)

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| usrFirstName | varchar(50) | Yes | The client said a name is enough (no profile pictures). |
| usrLastName | varchar(50) | Yes | |
| usrEmail | varchar(100) | Yes | Unique. Used to log in and for notifications. |
| usrActive | bit | Yes | Default `1`. Set to `0` when someone leaves instead of deleting them, so their NCRs and history stay. |
| usrPasswordHash | varchar(255) | No | **Prototype 2 (auth).** The scrypt hash of the password, stored as `salt:hash` (hex). Never the password itself. Empty for the seeded demo users, who cannot log in until a password is set. |
| usrMustChangePassword | bit | Yes | **Prototype 3 (P3-6, #520).** Default `0`. `1` while the user has a temporary password from an Administrator (added on the Users page, or Reset password). Until they choose their own, the API only lets them use `/api/auth/*`. Set back to `0` by `POST /api/auth/set-password`. |

**Built in:** Prototype 2 (login and register, issue #438). A user who registers
is put in **no group**, so they are read-only until an Administrator adds them
to a group. Registering never makes someone an Administrator.

**Prototype 3 (P3-6, #520):** the Users page lets an Administrator add users
(with a temporary password), choose their groups (`UserGroupMember`), reset a
password and turn an account off (`usrActive = 0`, which also deletes their
`UserSession` rows). Databases made before P3-6 get the new column from
`schema.sql` (`ALTER TABLE … ADD COLUMN IF NOT EXISTS`) the next time
`npm run seed` runs.

### UserSession

**Built in:** Prototype 2 (#438). One row per signed-in browser. The browser
holds only a random token in an `httpOnly` cookie; the server stores a hash of it,
so a copy of the database cannot be used to sign in.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| sesUserId | int | Yes | FK → `User.Id`. |
| sesTokenHash | char(64) | Yes | Unique. SHA-256 (hex) of the random session token. |
| sesCreatedAt | datetime | Yes | Set by the server. |
| sesExpiresAt | datetime | Yes | Created + 8 hours. Expired rows are ignored and deleted when found. |

### LoginAttempt (`login_attempt`)

**Built in:** Prototype 2 (#438). One row per failed sign-in, used to stop
guessing: 5 failures for one email in 15 minutes gives `429`. Kept in the
database (not memory) because Vercel can run each request on a different
instance. A good sign-in deletes that email's rows.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| lgaEmail | varchar(100) | Yes | Lower-case email that was tried. Not a foreign key, so unknown emails are counted too. |
| lgaAt | datetime | Yes | When the failure happened. |

### UserGroup

The roles. The client said one person can be in more than one group, so roles
live in their own table instead of a column on `User`.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| grpName | varchar(30) | Yes | Unique. One of `Quality`, `Engineering`, `Operations`, `Procurement`, `Administrator`. Users edit only their own group's section; Administrators edit everything; users in no group are read-only. `Operations` and `Procurement` both work on the Purchasing section. |

### UserGroupMember

Links users to groups (many-to-many).

| Column | Type | Required? | Notes |
|---|---|---|---|
| ugmUserId | int | Yes | PK (together with `ugmGroupId`). FK → `User.Id`. |
| ugmGroupId | int | Yes | PK (together with `ugmUserId`). FK → `UserGroup.Id`. |

---

## IsoDocument

The ISO details printed in the header and footer of form OPS-00011. The client
said the ISO document number does not change between NCRs, so it is stored once
here and every NCR points at it.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| isoDocumentNo | varchar(20) | Yes | `OPS-00011`. |
| isoTitle | varchar(100) | Yes | `Non-Conformance Report`. |
| isoAuthor | varchar(100) | Yes | `L. Nicholls`. |
| isoDocumentDate | date | Yes | `2013-08-12`. |
| isoApprovedBy | varchar(100) | Yes | `L. Pentland, Operations Manager`. |
| isoRevisionNo | varchar(10) | Yes | `013`. Text to keep the leading zero. |
| isoRevisionDate | date | Yes | `2020-07-14`. |

---

## NCRHistory

Who did what, when. One row per action. Rows are only ever added — never edited
or deleted. The client said timestamps and status changes matter most (for
turnaround time). (The issue calls this `ncr_history`.)

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| hstNCRId | int | Yes | FK → `NCR.Id`. |
| hstUserId | int | Yes | FK → `User.Id`. Who did it. |
| hstAction | varchar(50) | Yes | What happened, e.g. `Created`, `Updated`, `Engineering draft saved`, `Section completed`, `Sent back`, `Closed`, `Cancelled: <reason>`, `Attachment added`, `Attachment removed`. |
| hstFromStage | enum `ncr_stage` | No | Stage before the action. Only filled when the NCR moved to another group. |
| hstToStage | enum `ncr_stage` | No | Stage after the action. Empty when the NCR did not move, including when it is closed (it stays at the stage it was closed in). |
| hstFromStatus | enum `ncr_status` | No | Status before the action. Only filled when the status changed. |
| hstToStatus | enum `ncr_status` | No | Status after the action. |
| hstTimestamp | datetime | Yes | When it happened. Set by the server. |

---

## Enumerations

| Name | Values |
|---|---|
| `ncr_process_type` | `Supplier or Rec-Insp`, `WIP (Production Order)` |
| `ncr_status` | `Active`, `Closed` |
| `ncr_stage` | `Quality`, `Engineering`, `Operations` (shown as **Purchasing**). The database CHECK still allows the old `Procurement` and `Quality Close-out` so old rows can be moved over (see *NCRPurchasing*); nothing writes them any more. |
| `eng_disposition` | `Use As Is`, `Repair`, `Rework`, `Scrap` |
| `pur_decision` | `Return to Supplier (rework / replacement)`, `Rework In-House`, `Scrap in House`, `Defer for HBC Engineering Review` |
| `attachment_type` | `Picture`, `Video Link`, `Document` |
| `report_type` | `Full Report`, `Supplier Report` |
| `notification_type` | `Section ready`, `Sent back`, `Closed` (proposed, see `Notification`) |

---

## NCRPurchasing

**Built in:** Prototype 3 (#515 P3-1). Section 3 of the paper form, "Purchasing". It replaces the
three tables planned before (NCROperations, NCRProcurement, NCRClosure): the brief makes Purchasing
the **final** section, and the Purchasing agent completes it and **closes** the NCR. On screen the
section and its stage are always called **Purchasing**; in code the stage keeps the name
`Operations` (the history rows use it) and the API section key is `purchasing`. The `Operations` and
`Procurement` groups (and Administrators) fill it in.

At most one row per NCR (an optional section gets its own 1-to-0..1 table, like `NCREngineering`).
Every column except the keys may be empty in the database, because a draft keeps only what was
filled in; *Form: required to complete* says what submitting checks.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| purNCRId | int | Yes | FK → `NCR.Id`. Unique. |
| **Purchasing decision** | | | |
| purDecision | enum `pur_decision` | No | Form "Purchasing's Preliminary Decision". *Form: required to complete.* |
| purCARRaised | bit | No | Form "Was a CAR raised?". *Form: required to complete.* |
| purCARNumber | varchar(30) | No | Form "If yes, indicate CAR #". Required when `purCARRaised` is `1`. |
| purFollowUpRequired | bit | No | Form "Follow-up required?". *Form: required to complete.* |
| purFollowUpType | varchar(100) | No | Form "If yes, indicate type & expected date". Required when `purFollowUpRequired` is `1`. |
| purFollowUpDate | date | No | The expected date. Required when `purFollowUpRequired` is `1`. |
| **Supplier return** (only on a `Supplier or Rec-Insp` NCR; a WIP NCR has no supplier, so these stay empty) | | | |
| purReturnRequested | bit | No | "Does the supplier want the rejected items returned?". Required on a supplier NCR. |
| purRMANumber | varchar(50) | No | Required when `purReturnRequested` is `1`. |
| purCarrierName | varchar(100) | No | Required when `purReturnRequested` is `1`. |
| purCarrierAccountNo | varchar(50) | No | Required when `purReturnRequested` is `1`. |
| purDisposeOnSite | bit | No | Only when `purReturnRequested` is `0` (items going back cannot be disposed of). |
| purReplacementDate | date | No | When the replacement or reworked item will be received. |
| purSapReturnDone | bit | No | Supplier return completed in SAP. |
| purCreditExpected | bit | No | Expecting a credit from the supplier. |
| purBillSupplier | bit | No | Billing the supplier for rework costs. |
| **Sign-off and close** | | | |
| purManagerUserId | int | No | FK → `User.Id`. Form "Operations Manager" sign-off. *Form: required to complete.* |
| purDate | date | No | Date next to the sign-off. *Form: required to complete.* |
| purReinspectAcceptable | bit | No | Form "Re-Inspected Acceptable?". *Form: required to complete.* `0` closes the NCR **and** opens a new one (see Rules 5 and 8). |
| purInspectorUserId | int | No | FK → `User.Id`. Form "Inspector's Name". *Form: required to complete.* |
| purInspectDate | date | No | Form "Date" next to the inspector. *Form: required to complete.* |

The checkbox to the left of the Operations Manager's signature is **not** stored: the client said to
remove it. The new NCR made when the re-inspection fails is `NCR.ncrReplacementId` (no second column).

**Old data.** Before P3-1 an NCR could be at the `Procurement` or `Quality Close-out` stage.
`server/db/schema.sql` moves those history rows over each time it runs: `Procurement` becomes
`Operations`, and a close stops naming a stage, so the NCR stays at the stage it was closed in.

---

## Attachment

**Built in:** Prototype 3. The upload API is built (see *Attachments* in
api-contract.md); the UI is #378. Pictures, video links and documents for an
NCR. Many per NCR.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| attNCRId | int | Yes | FK → `NCR.Id`. |
| attType | enum `attachment_type` | Yes | `Picture`, `Video Link` or `Document`. |
| attFileName | varchar(255) | No | Original file name, for showing only. Never used as the storage path. Empty for a video link. |
| attLocation | varchar(500) | Yes | The Vercel Blob URL (path made by the server: `ncr-<NCR Id>/<random>.<ext>`), or the video URL. |
| attDescription | varchar(255) | No | |
| attUploadedByUserId | int | Yes | FK → `User.Id`. |
| attUploadedDate | datetime | Yes | Set by the server. |

---

## NCRReport

**Built in:** Prototype 2 for the full report shown in the browser and printed
to PDF; storing generated files is Prototype 3. Many per NCR (one per time a
report is generated).

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| rptNCRId | int | Yes | FK → `NCR.Id`. |
| rptType | enum `report_type` | Yes | `Full Report` (mirrors the paper form) or `Supplier Report` (the red fields, NCR number and pictures). |
| rptFileLocation | varchar(500) | Yes | File name follows `YYYY-NNN Supplier Name`. |
| rptGeneratedByUserId | int | Yes | FK → `User.Id`. |
| rptGeneratedDate | datetime | Yes | Set by the server. |

---

## Notification

**Built in:** Prototype 2. **Not on the ERD yet. Add it before the check-in.**

The Prototype 2 brief asks for *a notification system letting an engineer know
new NCRs have been created and completed by a Quality Inspector*, and for the
engineer to *notify Purchasing*. Email is Prototype 3, so in Prototype 2 the
notice is shown in the app (the bell in the top bar). A notice goes to a
**group**, not one person, because anyone in Engineering can pick up the NCR.
The server adds the row in the same transaction as the `Section completed`
history row.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| notNCRId | int | Yes | FK → `NCR.Id`. |
| notGroupId | int | Yes | FK → `UserGroup.Id`. The group that has to act, e.g. `Engineering` after Quality submits. |
| notType | enum `notification_type` | Yes | `Section ready`, `Sent back` or `Closed`. |
| notMessage | varchar(255) | Yes | E.g. `NCR 2026-012 is ready for Engineering`. |
| notCreatedByUserId | int | Yes | FK → `User.Id`. Who caused it. |
| notCreatedAt | datetime | Yes | Set by the server. |
| notReadAt | datetime | No | Empty until someone in the group opens it. One read flag per notice is enough for the prototype; a per-user read table can come later. |

---

## Changes the ERD still needs

Make these on the ERD image before the Prototype 2 check-in (the brief says
the data model is reviewed and submitted there):

1. `NCR`: add `ncrCreatedAt`, `ncrCreatedByUserId`, `ncrUpdatedAt`,
   `ncrUpdatedByUserId` and `ncrReplacementId` (all already in the database).
2. Add the `Notification` table and its links to `NCR`, `UserGroup` and `User`.
3. Add the `notification_type` enumeration.
4. Prototype 3 (#519 P3-5): remove `NCROperations`, `NCRProcurement` and
   `NCRClosure`; add `NCRPurchasing` with its links to `NCR` and `User` (twice:
   manager and inspector), and the `pur_decision` enumeration.

---

## Rules

1. **`ncrSupplierId` can be empty**, because a WIP (Production Order) NCR has
   no supplier — the defect was found in our own production. When
   `ncrProcessType` is `Supplier or Rec-Insp`, the app must require a supplier;
   when it is `WIP (Production Order)`, `ncrSupplierId` is left empty.
2. **`ncrStatus` only ever has two values: `Active` or `Closed`.** The client
   does not want any other status (no "Rejected", no "Pending"). If a
   re-inspection fails, the current NCR is closed and a brand new NCR is opened.
3. **One section per group.** Each group edits only its own section. The app
   uses the signed-in user (login, Prototype 2) to decide which section is
   editable. Without a session it falls back to the demo user picked in the
   top bar, which is for development only.
4. **Engineering is optional.** When `ncrEngineeringRequired` is `0`, no
   `NCREngineering` row is made and the NCR goes straight from Quality to
   Purchasing (stage `Operations`).
5. **Closing and replacing.** Closing an NCR sets `ncrStatus` to `Closed`. If a
   new NCR is started from it, the old NCR's `ncrReplacementId` points at the
   new one, and the new NCR starts at
   the Quality stage as `Active`.
6. **Drafts.** A draft is an NCR with `ncrIsDraft = 1`. It has `ncrStatus`
   `Active` and stage `Quality` (its first history row is `Draft saved`), so
   there is still no third status. While `ncrIsDraft = 1` the quality columns
   marked "Yes (not while a draft)" may be empty (the database allows `NULL`
   only for those, and the supplier/process check is skipped). Submitting
   Quality checks every field again and sets `ncrIsDraft = 0`. Only the creator
   can delete an NCR, and only while it is a draft. Drafts are left out of the
   list and the dashboard numbers unless asked for with `?draft=mine`.
7. **Cancelled.** Only an Administrator can cancel an NCR, and only while it is
   Active (not a draft). Cancelling sets `ncrStatus` to `Closed` and fills
   `ncrCancelReason`, so rule 2 still holds: "Cancelled" is a label the server
   works out (`displayStatus`), like "Draft". The history row is `Cancelled: `
   plus the reason (shortened with `…` to fit `hstAction`; the full reason is in
   `ncrCancelReason`) and the stage stays where it stopped. Decided in #449 D18 (question 7,
   option B); built in #478 B23.
8. **Purchasing closes the NCR.** Completing the Purchasing section (the last
   stage) writes `Section completed` and then `Closed` in the history, in one
   transaction, and tells Quality. When `purReinspectAcceptable` is `0` it also
   opens a new NCR from the old one's Quality fields (rule 5), the history says
   `Closed: Re-inspection failed`, and Quality is told to start the new NCR. A
   Closed NCR without that `Section completed` row was closed early (by hand,
   replaced or cancelled); the API sends this as `ncrPurchasingComplete`.
