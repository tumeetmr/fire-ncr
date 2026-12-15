# Data model — whole application

This is the contract for what an NCR is made of. Every other task reads this
file. The brief asks for *all fields, tables, and relationships for the entire
application … auditing information such as creation date, who created or
edited it, and whether it is active or closed*, so every table in
`server/db/schema.sql` is described here, and nothing that is not in it.
**The database is the truth:** when this file and `schema.sql` disagree, this
file is wrong. The **Built in** line under each table says when it got code.
If you think something here is wrong, say so in the group chat **before** you
write code against it.

**Sources**

- `server/db/schema.sql` (the tables as they really are). Checked line by line
  for Prototype 3 (#519 P3-5).
- `CrossFire NCR NonConforming Report.xlsx`, page 1 (form OPS-00011, rev 013).
  Yellow cell = required, blue cell = optional (legend is top right of page 1).
- `CrossfireNCR.docx` (the client's process description and Q&A answers).

![ERD — every table, column and relationship (Prototype 3)](images/erd-p3.png)

Older versions: [Prototype 2 ERD with columns](images/erd-with-columns.png).
What the Prototype 3 ERD must show is listed in [ERD checklist](#erd-checklist).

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

**Table name → ERD name**

The database uses `snake_case` table names; the ERD and the headings below use
the `PascalCase` name. Every column starts with a three-letter prefix for its
table, so a column name never clashes in a join.

| Database table | ERD / heading | Prefix | What it holds |
|---|---|---|---|
| `ncr` | `NCR` | `ncr` | One NCR and the Quality section (section 1) |
| `ncr_engineering` | `NCREngineering` | `eng` | The Engineering section (section 2), 0 or 1 per NCR |
| `ncr_purchasing` | `NCRPurchasing` | `pur` | The Purchasing section (section 3), 0 or 1 per NCR |
| `ncr_closeout` | `NCRCloseout` | `clo` | Quality close-out (re-inspection and close), 0 or 1 per NCR |
| `ncr_history` | `NCRHistory` | `hst` | Who did what to an NCR, when (audit, append-only) |
| `ncr_attachment` | `Attachment` | `att` | Pictures, video links and documents of an NCR |
| `email_log` | `EmailLog` | `eml` | Every email the app sent, sent or failed |
| `notification` | `Notification` | `not` | Notices in the app (the bell), sent to a group |
| `app_user` | `User` | `usr` | Everyone who signs in |
| `user_group` | `UserGroup` | `grp` | The roles |
| `user_group_member` | `UserGroupMember` | `ugm` | Which user is in which group (many-to-many) |
| `user_session` | `UserSession` | `ses` | One signed-in browser |
| `login_attempt` | `LoginAttempt` | `lga` | One failed sign-in (to slow down guessing) |
| `supplier` | `Supplier` | `sup` | Supplier names (a lookup list) |
| `product` | `Product` | `prod` | Items with their SAP number (a lookup list) |
| `iso_document` | `IsoDocument` | `iso` | The ISO details of form OPS-00011 |

---

## NCR (`ncr`)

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
| ncrEngineeringRequired | bit | Yes | **Not on the Excel form** — the client asked for it in the Q&A. Quality ticks it to say whether Engineering needs to disposition this NCR. The form and the server default it to Yes (`1`) when it is not sent; the database has no default. |
| ncrQualityUserId | int | Yes (not while a draft) | FK → `User.Id`. Form "Quality Representative's Name" (`U16`, yellow). |
| ncrQualityDate | date | Yes (not while a draft) | Form "Date" next to the Quality Rep's name (`AE16`, yellow). |
| ncrStatus | enum `ncr_status` | Yes | `Active` or `Closed`. Default `Active`. See rule 2. |
| ncrIsDraft | bit | Yes | `1` while the NCR is a saved draft (Quality not submitted yet), else `0`. Default `0`. Set on draft create, cleared when Quality is submitted. A draft is still `Active` at the `Quality` stage: this is how "draft" works without a third status. See rule 6. |
| ncrArchivedDate | datetime | No | Set when the NCR is compressed and archived (client: every 5 years). Empty until then. |
| ncrReplacementId | int | No | FK → `NCR.Id`. When a closed NCR is replaced, points to the new NCR. |
| ncrCancelReason | varchar(500) | No | Set when an Administrator cancels the NCR (`POST /api/ncrs/:id/cancel`, #478). Only allowed while `ncrStatus` is `Closed` (check `ncr_cancel_only_when_closed`). Empty for every other NCR. See rule 7. |
| ncrCreatedAt | datetime | Yes | **Audit.** Set by the server on insert. Never changes. |
| ncrCreatedByUserId | int | Yes | **Audit.** FK → `User.Id`. Who created the NCR. |
| ncrUpdatedAt | datetime | Yes | **Audit.** Set by the server on every save. Equals `ncrCreatedAt` on insert. |
| ncrUpdatedByUserId | int | Yes | **Audit.** FK → `User.Id`. Who saved it last. |

**Checks in the database:** `ncrQuantityReceived >= 1`; `ncrQuantityDefective`
between 1 and `ncrQuantityReceived`; `ncr_cancel_only_when_closed` (rule 7);
`ncr_supplier_matches_process` (rule 1, skipped while `ncrIsDraft = 1`).

**Stage is not a column.** Which section an NCR is waiting at is the
`hstToStage` of its newest `NCRHistory` row that has one, so the stage can never
disagree with the history.

---

## NCREngineering (`ncr_engineering`)

**Built in:** Prototype 2.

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

## Supplier (`supplier`)

**Built in:** Prototype 1. A lookup list for the "Supplier Name" dropdown.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| supName | varchar(100) | Yes | Unique. Shown in the "Supplier Name" dropdown and used in the PDF file name `YYYY-NNN Supplier Name`. |

---

## Product (`product`)

**Built in:** Prototype 1. A lookup list for "Description of Item (including SAP No.)".

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| prodSAPNumber | varchar(30) | Yes | Unique. The SAP number from "Description of Item (including SAP No.)". Text because it may have leading zeros. |
| prodDescription | varchar(255) | Yes | Item description, e.g. `Vibrating screen side plate`. |

---

## User (`app_user`)

Everyone who signs in. (`user` is a reserved word in Postgres, hence `app_user`.)

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| usrFirstName | varchar(50) | Yes | The client said a name is enough (no profile pictures). |
| usrLastName | varchar(50) | Yes | |
| usrEmail | varchar(100) | Yes | Unique, also when capital letters differ (index `app_user_email_lower`). Used to sign in and for email notices. |
| usrActive | bit | Yes | Default `1`. Set to `0` when someone leaves instead of deleting them, so their NCRs and history stay. |
| usrPasswordHash | varchar(255) | No | **Prototype 2 (auth).** The scrypt hash of the password, stored as `salt:hash` (hex). Never the password itself. Empty means the user cannot sign in yet. `npm run seed` gives every seeded user the development password (development database only, see `docs/how-we-work.md`). |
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

### UserSession (`user_session`)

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

### UserGroup (`user_group`)

The roles. The client said one person can be in more than one group, so roles
live in their own table instead of a column on `User`.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| grpName | varchar(30) | Yes | Unique. One of `Quality`, `Engineering`, `Operations`, `Procurement`, `Administrator`. Users edit only their own group's section; Administrators edit everything; users in no group are read-only. `Operations` and `Procurement` both work on the Purchasing section. |

### UserGroupMember (`user_group_member`)

Links users to groups (many-to-many).

| Column | Type | Required? | Notes |
|---|---|---|---|
| ugmUserId | int | Yes | PK (together with `ugmGroupId`). FK → `User.Id`. |
| ugmGroupId | int | Yes | PK (together with `ugmUserId`). FK → `UserGroup.Id`. |

---

## IsoDocument (`iso_document`)

**Built in:** Prototype 1. The ISO details printed in the header and footer of form OPS-00011. The client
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

## NCRHistory (`ncr_history`)

**Built in:** Prototype 1. Who did what, when. One row per action. Rows are only
ever added — never edited or deleted (except when a draft NCR is deleted whole).
The client said timestamps and status changes matter most (for turnaround
time). The server writes every row through `appendHistory()` in
`server/lib/audit.js`.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| hstNCRId | int | Yes | FK → `NCR.Id`. |
| hstUserId | int | Yes | FK → `User.Id`. Who did it. |
| hstAction | varchar(50) | Yes | What happened, one of `ACTIONS` in `server/lib/audit.js`: `Created`, `Draft saved`, `Updated`, `Engineering draft saved`, `Purchasing draft saved`, `Section completed`, `Sent back`, `Closed`, `Closed: <reason>` (e.g. `Closed: Re-inspection failed`), `Cancelled: <reason>` (shortened with `…` to fit), `Attachment added`, `Attachment removed`. |
| hstFromStage | enum `ncr_stage` | No | Stage before the action. Filled when the NCR moved on, was closed or was cancelled. |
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
| `ncr_stage` | `Quality`, `Engineering`, `Operations` (shown as **Purchasing**), `Quality Close-out` (shown as **Close-out**, status "With Quality (close-out)", P3-12). The database CHECK still allows the old `Procurement` so old rows can be moved over (see *NCRPurchasing*); nothing writes it any more. |
| `eng_disposition` | `Use As Is`, `Repair`, `Rework`, `Scrap` |
| `pur_decision` | `Return to Supplier (rework / replacement)`, `Rework In-House`, `Scrap in House`, `Defer for HBC Engineering Review` |
| `attachment_type` | `Picture`, `Video Link`, `Document` |
| `notification_type` | `Section ready`, `Sent back`, `Closed` |

Each enumeration is a `TEXT` column with a `CHECK (… IN (…))` in `schema.sql`
(not a Postgres `ENUM` type), so a value can be added with one `ALTER TABLE`.

---

## NCRPurchasing (`ncr_purchasing`)

**Built in:** Prototype 3 (#515 P3-1). Section 3 of the paper form, "Purchasing". It replaces the
tables planned before (NCROperations, NCRProcurement). Since P3-12 (#535) Purchasing no longer
closes the NCR: completing it hands the NCR to Quality for close-out (`NCRCloseout`). On screen the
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
| **Sign-off** | | | |
| purManagerUserId | int | No | FK → `User.Id`. Form "Operations Manager" sign-off. *Form: required to complete.* |
| purDate | date | No | Date next to the sign-off. *Form: required to complete.* |

The checkbox to the left of the Operations Manager's signature is **not** stored: the client said to
remove it.

**Old data.** Before P3-1 an NCR could be at the `Procurement` stage; `server/db/schema.sql` moves
those history rows to `Operations` each time it runs. Before P3-12 the re-inspection columns
(`purReinspectAcceptable`, `purInspectorUserId`, `purInspectDate`) were in this table: `schema.sql`
copies any saved values into `NCRCloseout`, then drops the columns.

---

## NCRCloseout (`ncr_closeout`)

**Built in:** Prototype 3 (#535 P3-12). The bottom of the paper form ("Re-Inspected Acceptable?",
"Inspector's Name", "Date"): the re-inspection is done by a **Quality inspector**, and closing the
NCR is Quality's decision. On screen the section is **Close-out**; its stage is `Quality Close-out`
and the API section key is `closeout`. The `Quality` group (and Administrators) fill it in.

One row per NCR at most, like `NCRPurchasing`; every column except the keys may be empty while it is
a draft.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| cloNCRId | int | Yes | FK → `NCR.Id`. Unique. |
| cloReinspectAcceptable | bit | No | Form "Re-Inspected Acceptable?". *Form: required to complete.* `0` closes the NCR **and** opens a new one (see Rules 5 and 8). |
| cloInspectorUserId | int | No | FK → `User.Id`. Form "Inspector's Name". *Form: required to complete.* |
| cloInspectDate | date | No | Form "Date" next to the inspector. *Form: required to complete.* |

The new NCR made when the re-inspection fails is `NCR.ncrReplacementId` (no second column).

**Old data.** An NCR that Purchasing closed before P3-12 keeps its history (a `Section completed`
out of `Operations` with no `hstToStage`). The API counts it as closed out (`ncrCloseoutComplete`),
so its stepper shows every step done, and its re-inspection was moved into this table.

---

## Attachment (`ncr_attachment`)

**Built in:** Prototype 3. The upload API is built (see *Attachments* in
api-contract.md); the UI is #378. Pictures, video links and documents for an
NCR. Many per NCR (index `ncr_attachment_ncr` on `attNCRId`).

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

## Notification (`notification`)

**Built in:** Prototype 2 (the bell); Purchasing notices Prototype 3 (#517).

The Prototype 2 brief asks for *a notification system letting an engineer know
new NCRs have been created and completed by a Quality Inspector*, and for the
engineer to *notify Purchasing*. Email is Prototype 3, so in Prototype 2 the
notice is shown in the app (the bell in the top bar). A notice goes to a
**group**, not one person, because anyone in Engineering can pick up the NCR.
The server adds the row in the same transaction as the `Section completed`
history row. The wording of every notice is in `server/lib/notices.js`.
Index `notification_group_created` on (`notGroupId`, `notCreatedAt`) serves the
bell's "newest first for my group" query.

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

## EmailLog (`email_log`)

**Built in:** Prototype 3 (P3-7).

Every email the app sends: one row per email, sent or failed. Each notice is
emailed to every active member of its group after the save has committed, so a
failed email never undoes an NCR (`server/lib/notify.js`, `server/lib/email.js`).
A new account (`POST /api/users`) also gets one email. An Administrator sees
the last 50 on the Users page, **Email log** tab (`GET /api/email-log`).
Index `email_log_created` on (`emlCreatedAt`) serves "newest first".

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| emlNotificationId | int | No | FK → `Notification.Id`. The notice the email is about. Empty for a new-account email. |
| emlTo | varchar(100) | Yes | Who it was meant for. Still the real person when `EMAIL_REDIRECT_TO` sent it to the demo inbox. |
| emlSubject | varchar(255) | Yes | E.g. `NCR 2026-012 is ready for Purchasing`. |
| emlStatus | enum | Yes | `sent` or `failed` (CHECK). |
| emlPreviewUrl | varchar(500) | No | The Ethereal preview link, when the email went to Ethereal (no Gmail account set). |
| emlError | varchar(500) | No | Why it failed. Empty when sent. |
| emlCreatedAt | datetime | Yes | Set by the server. |

**ERD:** `Notification` 1 ── 0..* `EmailLog` (one notice is emailed to everyone in its group).

---

## Audit columns

The brief asks for *creation date, who created or edited it, and whether it is
active or closed*. Where each one is kept:

| The brief asks for | Where |
|---|---|
| Creation date, created by | `NCR.ncrCreatedAt`, `NCR.ncrCreatedByUserId` |
| Last edit, edited by | `NCR.ncrUpdatedAt`, `NCR.ncrUpdatedByUserId` |
| Active or closed | `NCR.ncrStatus` (and `ncrCancelReason`, `ncrIsDraft` for the worked-out labels, rules 6 and 7) |
| Every change, by whom, when | `NCRHistory` (one row per action, never edited) |
| Who signed each section | `ncrQualityUserId` + `ncrQualityDate`, `engEngineerUserId` + `engDate`, `purManagerUserId` + `purDate`, `cloInspectorUserId` + `cloInspectDate` |
| Who uploaded a file | `Attachment.attUploadedByUserId`, `attUploadedDate` |
| Who caused a notice, and when it was read | `Notification.notCreatedByUserId`, `notCreatedAt`, `notReadAt` |
| Users are never deleted | `User.usrActive` = `0` instead, so old NCRs and history keep their names |

---

## Normalization

The tables are in third normal form: every column depends on its table's key
and nothing else.

- **Lookups are stored once.** Suppliers, products, users and the ISO document
  details each have their own table; an NCR keeps only their Id (FK). Renaming
  a supplier changes one row.
- **Optional sections live in their own 1-to-0..1 tables.** `NCREngineering`,
  `NCRPurchasing` and `NCRCloseout` have at most one row per NCR (`engNCRId` /
  `purNCRId` / `cloNCRId` is unique). An NCR that skips Engineering has no empty engineering columns.
- **Users and groups are many-to-many** through `UserGroupMember`, because one
  person can be in more than one group.
- **History and notices are append-only audit tables.** A row is added for
  each action; nothing is overwritten, so turnaround times can be worked out
  later.
- **Nothing that can be worked out is stored.** The stage comes from the newest
  history row, the labels *Draft*, *With …*, *Closed* and *Cancelled* from
  `displayStatus()` in `server/lib/workflow.js`, and *days open* from the
  dates.
- **Fixed lists are `CHECK`s,** not free text (see [Enumerations](#enumerations)).

---

## ERD checklist

`docs/images/erd-p3.png` (#519 P3-5) shows all **15 tables** above with every
column, the PK and FKs marked, and a crow's-foot line for each relationship
below. Nothing else: the old `NCROperations`, `NCRProcurement`, `NCRClosure`
and `NCRReport` boxes are gone (`NCRCloseout`, P3-12, is new) (the report is printed from the browser, #518,
and nothing about it is stored).

| From (many side) | Column | To (one side) | Line |
|---|---|---|---|
| `NCR` | `ncrIsoDocumentId` | `IsoDocument` | many NCRs → exactly 1 |
| `NCR` | `ncrSupplierId` | `Supplier` | many → 0..1 (empty for WIP) |
| `NCR` | `ncrProductId` | `Product` | many → 0..1 (empty only in a draft) |
| `NCR` | `ncrQualityUserId` | `User` | many → 0..1 |
| `NCR` | `ncrCreatedByUserId` | `User` | many → exactly 1 |
| `NCR` | `ncrUpdatedByUserId` | `User` | many → exactly 1 |
| `NCR` | `ncrReplacementId` | `NCR` (itself) | 0..1 → 0..1 (the new NCR after a failed re-inspection) |
| `NCREngineering` | `engNCRId` (unique) | `NCR` | 0..1 → exactly 1 |
| `NCREngineering` | `engEngineerUserId` | `User` | many → 0..1 |
| `NCRPurchasing` | `purNCRId` (unique) | `NCR` | 0..1 → exactly 1 |
| `NCRPurchasing` | `purManagerUserId` | `User` | many → 0..1 |
| `NCRCloseout` | `cloNCRId` (unique) | `NCR` | 0..1 → exactly 1 |
| `NCRCloseout` | `cloInspectorUserId` | `User` | many → 0..1 |
| `NCRHistory` | `hstNCRId` | `NCR` | many (1 or more) → exactly 1 |
| `NCRHistory` | `hstUserId` | `User` | many → exactly 1 |
| `Attachment` | `attNCRId` | `NCR` | many → exactly 1 |
| `Attachment` | `attUploadedByUserId` | `User` | many → exactly 1 |
| `Notification` | `notNCRId` | `NCR` | many → exactly 1 |
| `Notification` | `notGroupId` | `UserGroup` | many → exactly 1 |
| `Notification` | `notCreatedByUserId` | `User` | many → exactly 1 |
| `UserGroupMember` | `ugmUserId` (PK part) | `User` | many → exactly 1 |
| `UserGroupMember` | `ugmGroupId` (PK part) | `UserGroup` | many → exactly 1 |
| `UserSession` | `sesUserId` | `User` | many → exactly 1 |

`LoginAttempt` has no foreign key (`lgaEmail` is kept as typed, so unknown
emails are counted too): draw it on its own. Mark the audit columns of `NCR`
so they stand out.

---

## Sample data

`npm run seed` (`server/db/seed.js`) loads **17 NCRs in all seven display
statuses**, made over the last three months, so the dashboard, the queues, My
drafts, the bell and the report all have real data. NCR numbers follow the
order they were made in, as the app hands them out. Every NCR has its audit
columns and at least one history row; every submit has the same notice the app
would send (wording from `server/lib/notices.js`). Finished sections pass the
same checks as a real submit (the seed stops if one does not).

| NCR | Shows as | What it is for |
|---|---|---|
| 2026-001 | Closed | **Report demo**: all four sections, supplier return, CAR and follow-up, drawing updated |
| 2026-002 | Closed | All four sections, WIP (no supplier return) |
| 2026-003 | Closed | All four sections, scrapped on site and billed to the supplier |
| 2026-004 | Cancelled | Cancelled by an Administrator while With Purchasing |
| 2026-005 | Closed | Re-inspection failed at close-out: closed, and **replaced by 2026-012** |
| 2026-006 | With Quality (close-out) | Purchasing finished; close-out draft saved: in the Quality user's My drafts |
| 2026-007 | With Purchasing | WIP, so no supplier return |
| 2026-008 | With Purchasing | Engineering not required (Quality sent it straight to Purchasing) |
| 2026-009 | With Purchasing | Purchasing draft saved: in the Procurement user's My drafts |
| 2026-010 | With Engineering | Nothing started |
| 2026-011 | With Engineering | Engineering draft saved: in the Engineering user's My drafts |
| 2026-012 | With Quality | The replacement of 2026-005 (Quality is told to start it) |
| 2026-013 | With Engineering | Nothing started |
| 2026-014, 015, 016 | With Quality | 015 edited once, 016 WIP |
| 2026-017 | Draft | Only some fields filled in: in the Quality user's My drafts |

Totals: Draft 1, With Quality 4, With Engineering 3, With Purchasing 3,
With Quality (close-out) 1, Closed 4, Cancelled 1. Unread in the bell: Quality 1 (start 2026-012),
Engineering 2, Operations and Procurement 2 each.

**Demo NCR (not seeded).** Typed in live during the presentation, then taken
through Engineering, Purchasing and Close-out (#522 P3-8 turns it into the quick-fill
data):

| Field | Value |
|---|---|
| Identify Process Applicable | Supplier or Rec-Insp |
| Supplier Name | Elexar Inc. (seeded as a supplier, with no NCRs) |
| Description of Item | Crusher jaw mounting bracket (SAP 009105) |
| PO or Prod. No. / Sales Order No. | PO-45110 / SO-10390 |
| Quantity Received / Defective | 40 / 4 |
| Description of Defect | Four brackets have the mounting holes drilled 3 mm off centre. |
| Item marked Nonconforming | Yes |
| Engineering required | Yes |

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
8. **Quality closes the NCR at close-out** (P3-12, #535; before it, Purchasing
   closed it). Completing Purchasing moves the NCR to `Quality Close-out` and
   tells Quality. Completing Close-out (the last stage) writes `Section
   completed` and then `Closed` in the history, in one transaction, and tells
   Quality. When `cloReinspectAcceptable` is `0` it also opens a new NCR from
   the old one's Quality fields (rule 5), the history says `Closed:
   Re-inspection failed`, and Quality is told to start the new NCR. A Closed NCR
   without that `Section completed` row was closed early (by hand, replaced or
   cancelled); the API sends this as `ncrCloseoutComplete` (and
   `ncrPurchasingComplete` for the Purchasing section alone).
