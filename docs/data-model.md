# Data model — Prototype 1

This is the contract for what an NCR is made of. Every other task reads this
file. If you think something here is wrong, say so in the group chat **before**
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
  (`0` / `1`), `date` (`YYYY-MM-DD`), `datetime` (date and time), or `enum`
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
| supplier | `Supplier` |
| product | `Product` |
| app_user | `User` (+ `UserGroup`, `UserGroupMember` for roles) |
| ncr_history | `NCRHistory` |

`IsoDocument`, `UserGroup` and `UserGroupMember` are also in Prototype 1,
because `NCR` and `User` point at them.

---

## NCR

The main record. One row per NCR. Holds the Quality Representative's part of the
form (section 1/ on page 1) plus the audit columns.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. Internal id — users never see it. |
| ncrNumber | char(8) | Yes | Unique. Form "NCR No." (`AC5`, yellow). Format `YYYY-NNN`, e.g. `2026-001`: year, then a 3-digit number that restarts each year. |
| ncrIsoDocumentId | int | Yes | FK → `IsoDocument.Id`. Which version of form OPS-00011 this NCR was made on. |
| ncrProcessType | enum `ncr_process_type` | Yes | Form "Identify Process Applicable" (rows 6–7, yellow). `Supplier or Rec-Insp` or `WIP (Production Order)`. |
| ncrSupplierId | int | No | FK → `Supplier.Id`. Form "Supplier Name" (`M7`, yellow). Empty for WIP — see rule 1. |
| ncrProductId | int | Yes | FK → `Product.Id`. Form "Description of Item (including SAP No.)" (`B9`, yellow). |
| ncrPOProductionNo | varchar(30) | Yes | Form "PO or Prod. No." (`AC6`, yellow). Typed in by hand. Text, not a number, because it can have letters or leading zeros. |
| ncrSalesOrderNo | varchar(30) | Yes | Form "Sales Order No." (`AC7`, yellow). Typed in by hand (client confirmed it is not a list). |
| ncrQuantityReceived | int | Yes | Form "Quantity Received" (`AF8`, yellow). 1 or more. |
| ncrQuantityDefective | int | Yes | Form "Quantity Defective" (`AF9`, yellow). 1 or more, and not more than `ncrQuantityReceived`. |
| ncrDefectDescription | text | Yes | Form "Description of Defect" (`B11`, yellow). |
| ncrItemMarked | bit | Yes | Form "Item marked Nonconforming" Yes / No (row 15, yellow). |
| ncrEngineeringRequired | bit | Yes | **Not on the Excel form** — the client asked for it in the Q&A. Quality ticks it to say whether Engineering needs to disposition this NCR. Default `1`. |
| ncrQualityUserId | int | Yes | FK → `User.Id`. Form "Quality Representative's Name" (`U16`, yellow). |
| ncrQualityDate | date | Yes | Form "Date" next to the Quality Rep's name (`AE16`, yellow). |
| ncrStatus | enum `ncr_status` | Yes | `Active` or `Closed`. Default `Active`. See rule 2. |
| ncrArchivedDate | datetime | No | Set when the NCR is compressed and archived (client: every 5 years). Empty until then. |
| ncrReplacementId | int | No | FK → `NCR.Id`. When a closed NCR is replaced, points to the new NCR. |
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

### UserGroup

The roles. The client said one person can be in more than one group, so roles
live in their own table instead of a column on `User`.

| Column | Type | Required? | Notes |
|---|---|---|---|
| Id | int | Yes | PK, auto-increment. |
| grpName | varchar(30) | Yes | Unique. One of `Quality`, `Engineering`, `Operations`, `Procurement`, `Administrator`. Users edit only their own group's section; Administrators edit everything; users in no group are read-only. |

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
| hstAction | varchar(50) | Yes | What happened, e.g. `Created`, `Updated`, `Section completed`, `Sent back`, `Closed`. |
| hstFromStage | enum `ncr_stage` | No | Stage before the action. Only filled when the NCR moved to another group. |
| hstToStage | enum `ncr_stage` | No | Stage after the action. |
| hstFromStatus | enum `ncr_status` | No | Status before the action. Only filled when the status changed. |
| hstToStatus | enum `ncr_status` | No | Status after the action. |
| hstTimestamp | datetime | Yes | When it happened. Set by the server. |

---

## Enumerations

| Name | Values |
|---|---|
| `ncr_process_type` | `Supplier or Rec-Insp`, `WIP (Production Order)` |
| `ncr_status` | `Active`, `Closed` |
| `ncr_stage` | `Quality`, `Engineering`, `Operations`, `Procurement`, `Quality Close-out` |
| `eng_disposition` | `Use As Is`, `Repair`, `Rework`, `Scrap` |

---

## Not in Prototype 1

These tables are on the ERD but are built in a later sprint, so nobody builds
them yet: `NCROperations` (section 3/ Purchasing), `NCRProcurement` (buyer
section from the Q&A), `NCRClosure` (re-inspection and close-out),
`Attachment` (pictures, video links, documents) and `NCRReport` (generated
PDFs). Their columns are on the full ERD.

---

## Rules

1. **`ncrSupplierId` can be empty**, because a WIP (Production Order) NCR has
   no supplier — the defect was found in our own production. When
   `ncrProcessType` is `Supplier or Rec-Insp`, the app must require a supplier;
   when it is `WIP (Production Order)`, `ncrSupplierId` is left empty.
2. **`ncrStatus` only ever has two values: `Active` or `Closed`.** The client
   does not want any other status (no "Rejected", no "Pending"). If a
   re-inspection fails, the current NCR is closed and a brand new NCR is opened.
