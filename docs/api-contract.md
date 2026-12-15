# API contract — Prototype 1

This is the list of every web address (endpoint) the frontend calls on the
backend. The frontend and backend are written by different people at the same
time, so **both sides code against this file**. If you need an endpoint that is
not here, or a field that is missing, say so in the group chat **before** you
write code against it. Then update this file in a pull request.

Field names come from [data-model.md](data-model.md). If a name here and a name
there disagree, data-model.md wins. Say so in the group chat so this file can be
fixed.

---

## The two response shapes

Every endpoint answers with one of these two shapes. You never have to guess.

**It worked:**

```json
{ "ok": true, "data": { } }
```

`data` is an object or an array. Each endpoint below says which.

**It did not work:**

```json
{ "ok": false, "errors": { "ncrSalesOrderNo": "Sales Order No. is required" } }
```

`errors` is an object. Each **key** is the name of the field that is wrong, and
each **value** is a message you can show the user next to that field. When the
problem is not about one field (for example, the NCR does not exist), the key
is `_form`:

```json
{ "ok": false, "errors": { "_form": "NCR 57 was not found" } }
```

**How to call an endpoint from the frontend:**

```js
const response = await fetch("/api/ncrs?status=Active");
const body = await response.json();

if (body.ok) {
  // use body.data
} else {
  // show body.errors next to the matching fields
}
```

Check `body.ok`. Do not check the status code first. The status code only helps
with debugging in the Network tab (F12).

| Status code | Meaning |
|---|---|
| `200` | It worked. |
| `201` | It worked and something new was created (`POST /api/ncrs`, `POST /api/ncrs/:id/attachments`). |
| `400` | You sent something wrong. See `errors`. |
| `404` | The NCR, the attachment, or the section name in the address does not exist. |
| `500` | The server crashed. Look at the terminal where you ran `npm start`. |

---

## Rules for every endpoint

- **Field names** in JSON are the column names from data-model.md, exactly
  (`ncrSalesOrderNo`, not `salesOrderNo` or `sales_order_no`).
- **`:id` in an address is the NCR's `Id`**, the internal number (for example,
  `/api/ncrs/12`). It is **not** the NCR number (`2026-001`). Every response
  includes both.
- **Dates** (`date` in the data model) are text in `"YYYY-MM-DD"` format, for
  example `"2026-10-01"`.
- **Date-times** (`datetime`) are text in ISO format in UTC, for example
  `"2026-10-01T14:05:00Z"`. Use `new Date(value)` to read one.
- **Yes / No fields** (`bit`) are `true` or `false` in JSON, not `1` or `0`.
- **Empty fields** are `null`. They are never left out and never `""`.
- **When you send JSON** (`POST` and `PATCH`), set the header
  `Content-Type: application/json`.
- **The server fills in** `Id`, `ncrNumber`, `ncrStatus`, `ncrCreatedAt`,
  `ncrCreatedByUserId`, `ncrUpdatedAt`, `ncrUpdatedByUserId` and every history
  row. If you send them, they are ignored.

### Stage

`ncrStage` tells you whose turn it is: `Quality`, `Engineering` or `Operations`
(the `ncr_stage` list). `Operations` is the **Purchasing** stage: always show
`STAGE_LABEL[ncrStage]` (`js/utils/workflow.js`, also in `GET /api/lookups` as
`stageLabels`), never the raw word. A Closed NCR stays at the stage it was
closed in. It is **not a
column in the database**. The server works it out from the newest
`NCRHistory` row (`hstToStage`) and adds it to every NCR it sends you. You can
read it and filter by it, but you cannot send it.

### Display status

`displayStatus` is the one label to show as an NCR's **Status**. The server works
it out (it is not a column, and you cannot send it). It is in every item of
`GET /api/ncrs` and in `GET /api/ncrs/:id`. `ncrStatus` and `ncrStage` stay as
they are. "Draft" and "Cancelled" are only labels, **not** extra statuses: the
only statuses are still `Active` and `Closed`.

| `displayStatus` | When |
|---|---|
| `Cancelled` | `ncrStatus` is `Closed` and `ncrCancelReason` is set (an Administrator cancelled it, see `POST /api/ncrs/:id/cancel`). |
| `Closed` | `ncrStatus` is `Closed` and it was not cancelled. |
| `Draft` | `ncrIsDraft` is `1` (checked after Closed). |
| `With Quality` | Active, stage `Quality`. |
| `With Engineering` | Active, stage `Engineering`. |
| `With Purchasing` | Active, stage `Operations`. |
| `With Quality (close-out)` | Active, stage `Quality Close-out` (P3-12). |

`ncrCloseoutComplete` (`true` / `false`, in every list item and in
`GET /api/ncrs/:id`) is `true` once Quality completed close-out (an NCR that
Purchasing closed before P3-12 counts too). A Closed NCR with `false` was closed
early (by hand, replaced or cancelled), so the screens show where it stopped
instead of "all stages done". `ncrPurchasingComplete` is the same for the
Purchasing section alone.

### Sections

The `:section` in the section addresses is one of these words:

| `:section` | Part of the form | Table | In Prototype 1? |
|---|---|---|---|
| `quality` | 1/ Quality Representative | `NCR` | Yes |
| `engineering` | 2/ Engineering | `NCREngineering` | Yes |
| `purchasing` | 3/ Purchasing (decision, supplier return, sign-off) | `NCRPurchasing` | No, Prototype 3 |
| `closeout` | Quality close-out (re-inspection, inspector, date) | `NCRCloseout` | No, Prototype 3 (P3-12) |

Who may save and submit each: `quality` the Quality group, `engineering` the
Engineering group, `purchasing` the Operations and Procurement groups,
`closeout` the Quality group. Administrators can do all four; anyone else gets
`403`. `purchasing` and `closeout` can only be saved while the NCR is at their
stage (`400` "This NCR is not ready for … yet").

Any other word returns `404`.

---

## Which page calls which endpoint

Each page owner writes their name in this table. If your page is not here, add
it.

| Page | File | Endpoints it calls | Owner |
|---|---|---|---|
| Dashboard | `index.html` | `GET /api/stats`, `GET /api/ncrs?limit=5` | |
| NCR log (the dashboard) | `pages/dashboard.html` | `GET /api/ncrs` (the whole log; the page filters, sorts and pages it in the browser), `GET /api/ncrs?draft=mine` (the user's drafts, for My drafts), `GET /api/lookups` (for the filter dropdowns), `GET /api/ncrs/export` (Export CSV) | |
| New NCR | `pages/ncr-edit.html?new` (makes an empty draft, then edits it) | `POST /api/ncrs` with `{ "draft": true }` | |
| NCR details | `pages/ncr-details.html` | `GET /api/ncrs/:id` | |
| Edit NCR | `pages/ncr-edit.html` | `GET /api/ncrs/:id`, `GET /api/lookups`, `PATCH /api/ncrs/:id/sections/:section`, `POST /api/ncrs/:id/sections/:section/submit` | |

---

## Summary

| Method | Address | What it does |
|---|---|---|
| `GET` | `/api/ncrs` | Get the list of NCRs, optionally filtered. |
| `GET` | `/api/ncrs/export` | Download the filtered NCR log as a `.csv` file Excel opens. |
| `GET` | `/api/ncrs/:id` | Get one NCR with its engineering section and history. |
| `POST` | `/api/ncrs` | Create a new NCR from the quality section, or save it as a draft (`"draft": true`). |
| `DELETE` | `/api/ncrs/:id` | Delete a draft. Only its creator can, and only while it is a draft. |
| `POST` | `/api/ncrs/:id/close` | Close an Active NCR, optionally opening a replacement. |
| `POST` | `/api/ncrs/:id/cancel` | Cancel an Active NCR. Administrators only, a reason is required. |
| `PATCH` | `/api/ncrs/:id/sections/:section` | Edit a section. `quality` is checked; other sections save as drafts with no checking. |
| `POST` | `/api/ncrs/:id/sections/:section/submit` | Finish a section. Checked; refused if fields are missing. |
| `GET` | `/api/ncrs/:id/attachments` | Get the pictures and documents on one NCR. |
| `POST` | `/api/ncrs/:id/attachments` | Upload one picture or document, or add a video link. |
| `GET` | `/api/ncrs/:id/attachments/:attachmentId/download` | Download one file. |
| `DELETE` | `/api/ncrs/:id/attachments/:attachmentId` | Remove one attachment. |
| `GET` | `/api/lookups` | Suppliers, products, users and fixed lists for dropdowns. |
| `GET` | `/api/stats` | Numbers for the dashboard cards. |
| `GET` | `/api/config` | Settings the browser needs before sign-in (`demoMode`). Open to everyone. |
| `GET` | `/api/email-log` | The last 50 emails the app sent, sent or failed. Administrators only. |

---

## GET /api/ncrs

Get the list of NCRs, newest first (by `ncrCreatedAt`).

### What you send

Nothing in the body. Every filter is optional and goes in the address. Leave
out any filter you do not need. Filters combine with AND.

| Filter | Example | What it does |
|---|---|---|
| `status` | `?status=Closed` | `Active` or `Closed`. `Closed` includes cancelled NCRs; use `displayStatus` to tell them apart. |
| `stage` | `?stage=Engineering` or `?stage=Quality,Quality Close-out` | Only NCRs at this stage, or at any of the comma-separated stages. |
| `displayStatus` | `?displayStatus=With%20Engineering` | Only NCRs with this display status (the values are in *Display status* above). `Draft` also means `draft=mine`. |
| `search` | `?search=acme` | Matches any part of the NCR number, supplier name, product SAP number, product description, PO / Prod. No., Sales Order No. or defect description. Upper and lower case are treated the same. |
| `supplierId` | `?supplierId=3` | Only NCRs for this supplier (`Supplier.Id`). |
| `processType` | `?processType=WIP%20(Production%20Order)` | `Supplier or Rec-Insp` or `WIP (Production Order)`. |
| `from` | `?from=2026-01-01` | `ncrQualityDate` on or after this date. |
| `to` | `?to=2026-12-31` | `ncrQualityDate` on or before this date. |
| `draft` | `?draft=all` | Only the current user's drafts. `mine`: NCRs they created and have not submitted. `engineering`: Active NCRs at Engineering whose Engineering section they saved as a draft (`PATCH …/sections/engineering?draft=true`) since it last arrived there. `all`: all of them (the dashboard's My drafts). `purchasing` / `closeout`: the same for Purchasing and Close-out (`PATCH …/sections/purchasing?draft=true`, `…/closeout?draft=true`). Each item then has `ncrDraftSection`, `quality`, `engineering`, `purchasing` or `closeout`. Without it, unsubmitted drafts are **not** in the list. |
| `limit` | `?limit=5` | Return at most this many. Leave it out to get all of them. |

Example: `GET /api/ncrs?status=Active&search=acme`

A draft item has `ncrIsDraft: 1`. Its unfilled fields are `null`, so `product`
and `qualityUser` can be `null` too (a draft may have no product or Quality
Representative yet).

Remember to encode what the user typed:
`"/api/ncrs?search=" + encodeURIComponent(text)`.

### What comes back

`200`. `data` is an **array**. Each item is a short summary for a table row,
not the full NCR. An empty result is `[]`, not an error.

```json
{
  "ok": true,
  "data": [
    {
      "Id": 12,
      "ncrNumber": "2026-012",
      "ncrStatus": "Active",
      "ncrStage": "Engineering",
      "displayStatus": "With Engineering",
      "ncrProcessType": "Supplier or Rec-Insp",
      "supplier": { "Id": 3, "supName": "Acme Steel" },
      "product": { "Id": 7, "prodSAPNumber": "004512", "prodDescription": "Vibrating screen side plate" },
      "ncrPOProductionNo": "PO-44821",
      "ncrSalesOrderNo": "SO-10233",
      "ncrQuantityReceived": 40,
      "ncrQuantityDefective": 4,
      "ncrDefectDescription": "Holes drilled 3 mm off centre on four plates.",
      "ncrQualityDate": "2026-09-28",
      "ncrCreatedAt": "2026-09-28T15:12:00Z",
      "ncrUpdatedAt": "2026-09-29T09:40:00Z",
      "ncrClosedAt": null,
      "qualityUser": { "Id": 2, "usrFirstName": "Sam", "usrLastName": "Lee" },
      "replacement": null
    }
  ]
}
```

`supplier` is `null` for a `WIP (Production Order)` NCR.

`qualityUser` is the person who raised the NCR (`ncrQualityUserId`).

`ncrClosedAt` is when the NCR was closed (from its history), or `null` while
it is still active.

`replacement` is `null` unless the NCR was replaced. Then it is the new NCR:
`{ "Id": 19, "ncrNumber": "2026-019" }`.

### Errors

`400` if a filter has a bad value, for example `?status=Open`, `?displayStatus=Done` or
`?from=yesterday`:

```json
{ "ok": false, "errors": { "status": "status must be Active or Closed" } }
```

---

## GET /api/ncrs/export

Download the NCR log as a file Excel opens (#442 B22, client: *export the
tracking log directly into Excel*). The dashboard's **Export CSV** button calls
it with the filters on screen. PDF stays the browser print route (report page).

### What you send

The **same filters as `GET /api/ncrs`**, checked the same way (a wrong filter
gives the same `400`). The rows are the same rows `GET /api/ncrs` would return,
newest first. Example: `GET /api/ncrs/export?status=Active&search=acme`

### What comes back

`200` with a file, **not** the usual `{ ok, data }` JSON:

- `Content-Type: text/csv; charset=utf-8`
- `Content-Disposition: attachment; filename="ncr-log-YYYY-MM-DD.csv"` (today in Ontario)

| Column | Value |
|---|---|
| NCR no. | `ncrNumber` |
| Supplier | `supName`, or `Not applicable (WIP)` |
| Item | `prodSAPNumber - prodDescription`, empty for a draft with no product |
| Defect | `ncrDefectDescription` |
| Status | `displayStatus` |
| Created | `ncrCreatedAt`, as `YYYY-MM-DD HH:MM` Ontario time |
| Last updated | `ncrUpdatedAt`, same form |
| Link | Full address of the NCR's details page |

- The file starts with a UTF-8 byte order mark so Excel shows accents.
- Every cell is quoted. A cell starting with `=`, `+`, `-` or `@` gets a `'`
  in front so Excel shows it as text and never runs it as a formula.
- No matches gives a file with only the header row, not an error.

**Decision:** `.csv`, not `.xlsx`. Excel opens it directly and it needs no new
dependency; a real `.xlsx` (formatting, several sheets) can come later if the
client asks.

## GET /api/ncrs/:id

Get one NCR with everything on it: the quality section, the engineering
section and the history.

### What you send

Nothing. Put the NCR's `Id` in the address. Example: `GET /api/ncrs/12`.

### What comes back

`200`. `data` is **one object**. `replacement` is the NCR that replaced this one
and `replaces` is the NCR this one replaced; each is `{ "Id", "ncrNumber" }` or
`null`.

```json
{
  "ok": true,
  "data": {
    "Id": 12,
    "ncrNumber": "2026-012",
    "ncrStatus": "Active",
    "ncrStage": "Engineering",
    "displayStatus": "With Engineering",
    "ncrProcessType": "Supplier or Rec-Insp",
    "ncrSupplierId": 3,
    "supplier": { "Id": 3, "supName": "Acme Steel" },
    "ncrProductId": 7,
    "product": { "Id": 7, "prodSAPNumber": "004512", "prodDescription": "Vibrating screen side plate" },
    "ncrPOProductionNo": "PO-44821",
    "ncrSalesOrderNo": "SO-10233",
    "ncrQuantityReceived": 40,
    "ncrQuantityDefective": 4,
    "ncrDefectDescription": "Holes drilled 3 mm off centre on four plates.",
    "ncrItemMarked": true,
    "ncrEngineeringRequired": true,
    "ncrQualityUserId": 2,
    "qualityUser": { "Id": 2, "usrFirstName": "Sam", "usrLastName": "Lee" },
    "ncrQualityDate": "2026-09-28",
    "ncrArchivedDate": null,
    "ncrCreatedAt": "2026-09-28T15:12:00Z",
    "ncrCreatedByUserId": 2,
    "ncrUpdatedAt": "2026-09-29T09:40:00Z",
    "ncrUpdatedByUserId": 5,

    "isoDocument": {
      "isoDocumentNo": "OPS-00011",
      "isoTitle": "Non-Conformance Report",
      "isoAuthor": "L. Nicholls",
      "isoDocumentDate": "2013-08-12",
      "isoApprovedBy": "L. Pentland, Operations Manager",
      "isoRevisionNo": "013",
      "isoRevisionDate": "2020-07-14"
    },

    "replacement": null,
    "replaces": { "Id": 11, "ncrNumber": "2026-011" },

    "engineering": {
      "Id": 4,
      "engNCRId": 12,
      "engDisposition": "Rework",
      "engDispositionSteps": null,
      "engCustomerNotify": false,
      "engDrawingUpdate": null,
      "engOriginalRev": "B",
      "engUpdatedRev": null,
      "engRevisionDate": null,
      "engEngineerUserId": 5,
      "engineerUser": { "Id": 5, "usrFirstName": "Priya", "usrLastName": "Shah" },
      "engDate": null
    },

    "purchasing": null,

    "history": [
      {
        "Id": 30,
        "hstUserId": 2,
        "user": { "Id": 2, "usrFirstName": "Sam", "usrLastName": "Lee" },
        "hstAction": "Created",
        "hstFromStage": null,
        "hstToStage": "Quality",
        "hstFromStatus": null,
        "hstToStatus": "Active",
        "hstTimestamp": "2026-09-28T15:12:00Z"
      },
      {
        "Id": 31,
        "hstUserId": 2,
        "user": { "Id": 2, "usrFirstName": "Sam", "usrLastName": "Lee" },
        "hstAction": "Section completed",
        "hstFromStage": "Quality",
        "hstToStage": "Engineering",
        "hstFromStatus": null,
        "hstToStatus": null,
        "hstTimestamp": "2026-09-28T15:12:00Z"
      }
    ]
  }
}
```

Notes:

- `supplier`, `product`, `qualityUser`, `engineerUser` and `user` are the
  looked-up rows, so you can show names without a second call. The `...Id`
  field next to each is the same number.
- `engineering` is `null` when nobody has saved the engineering section yet,
  and always `null` when `ncrEngineeringRequired` is `false`.
- `purchasing` is `null` until someone saves the Purchasing section. Then it
  is the `NCRPurchasing` row plus `managerUser` (the looked-up person, like
  `engineerUser`).
- `closeout` is `null` until someone saves the Close-out section. Then it is
  the `NCRCloseout` row plus `inspectorUser`.
- `history` is oldest first. It is never empty, because creating an NCR adds
  a row.

### Errors

`404` if there is no NCR with that `Id`:

```json
{ "ok": false, "errors": { "_form": "NCR 57 was not found" } }
```

---

## POST /api/ncrs

Create a new NCR. You send the quality section (section 1/ of the form). The
server checks it, gives it the next NCR number, and saves it.

The quality columns cannot be empty in the database, so this call **is
checked**. It works like the quality section's submit: the new NCR starts
`Active` and moves to the `Engineering` stage. If `ncrEngineeringRequired` is
`false`, it moves to `Operations` instead.

### What you send

```json
{
  "ncrProcessType": "Supplier or Rec-Insp",
  "ncrSupplierId": 3,
  "ncrProductId": 7,
  "ncrPOProductionNo": "PO-44821",
  "ncrSalesOrderNo": "SO-10233",
  "ncrQuantityReceived": 40,
  "ncrQuantityDefective": 4,
  "ncrDefectDescription": "Holes drilled 3 mm off centre on four plates.",
  "ncrItemMarked": true,
  "ncrEngineeringRequired": true,
  "ncrQualityUserId": 2,
  "ncrQualityDate": "2026-09-28"
}
```

What the server checks (these are also the checks for
`POST /api/ncrs/:id/sections/quality/submit`):

| Field | Rule |
|---|---|
| `ncrProcessType` | Required. `Supplier or Rec-Insp` or `WIP (Production Order)`. |
| `ncrSupplierId` | Required when `ncrProcessType` is `Supplier or Rec-Insp`, and must be a real supplier. Must be `null` for `WIP (Production Order)`. |
| `ncrProductId` | Required. Must be a real product. |
| `ncrPOProductionNo` | Required. Up to 30 characters. |
| `ncrSalesOrderNo` | Required. Up to 30 characters. |
| `ncrQuantityReceived` | Required. Whole number, 1 or more. |
| `ncrQuantityDefective` | Required. Whole number, 1 or more, and not more than `ncrQuantityReceived`. |
| `ncrDefectDescription` | Required. |
| `ncrItemMarked` | Required. `true` or `false`. |
| `ncrEngineeringRequired` | Optional. `true` or `false`. Default `true`. |
| `ncrQualityUserId` | Required. Must be a real, active user. |
| `ncrQualityDate` | Required. `YYYY-MM-DD`. |

### What comes back

`201`. `data` is the **whole new NCR**, the same shape as
`GET /api/ncrs/:id`, including the `Id` and the `ncrNumber` the server made.
Use `data.Id` to go to the details page.

```json
{
  "ok": true,
  "data": {
    "Id": 13,
    "ncrNumber": "2026-013",
    "ncrStatus": "Active",
    "ncrStage": "Engineering",
    "...": "every other field, as in GET /api/ncrs/:id"
  }
}
```

### Saving as a draft

Send `"draft": true` with whatever the user has filled in so far. A draft is
**not checked for missing fields**: every quality field is optional, and blank
(`null` or `""`) fields are left empty. Fields that **are** filled in are still
checked, because the database cannot store a wrong value (a quantity that is
not a whole number, a product that does not exist, `Quantity Defective` above
`Quantity Received` when both are sent, and so on). Those give `400`.

```json
{ "draft": true, "ncrDefectDescription": "Holes drilled off centre" }
```

What the server does for a draft:

- Reserves the NCR number now (`ncrNumber` is set at the first save).
- Saves the row as `ncrStatus: "Active"`, stage `Quality`, with
  `ncrIsDraft: 1`. There is no `Draft` status (see data-model.md, rule 2).
- Adds one `Draft saved` row to the history. Saving the draft again with
  `PATCH ...?draft=true` adds **no** history row while the NCR is still a draft.
- Leaves it out of `GET /api/ncrs` (and the dashboard numbers). The creator
  finds it with `GET /api/ncrs?draft=mine`.

To finish it, use the normal `POST /api/ncrs/:id/sections/quality/submit`. That
runs every check, moves the NCR to the next stage and sets `ncrIsDraft` to `0`.

### Errors

`400` with one entry per wrong field. Nothing is saved.

```json
{
  "ok": false,
  "errors": {
    "ncrSalesOrderNo": "Sales Order No. is required",
    "ncrQuantityDefective": "Quantity Defective cannot be more than Quantity Received"
  }
}
```

`draft` that is not `true` or `false` gives `400` (`"draft": "Must be true or false"`).

---

## DELETE /api/ncrs/:id

Delete an NCR that is still a draft, with its history, engineering row and
attachments. Only the person who created the draft can do it.

### What you send

Nothing in the body.

### What comes back

`200`. `data` is `{ "Id": 14, "ncrNumber": "2026-014" }` (the NCR that was deleted).

### Errors

- `400` with `_form` if the NCR is not a draft (`ncrIsDraft` is `0`). A real NCR
  is never deleted.
- `403` with `_form` if the NCR is a draft made by someone else.
- `404` if the NCR does not exist.

```json
{ "ok": false, "errors": { "_form": "Only a draft can be deleted" } }
```

---

## PATCH /api/ncrs/:id/sections/:section

Save changes to one section. It does not move the NCR to the next stage.

- **`quality` is checked.** This is how an NCR is edited, so the server runs
  the same checks as `POST /api/ncrs` on the saved values combined with what
  you send. If anything is wrong you get `400` with the field errors and
  **nothing is saved**.
- **Other sections are saved as drafts** (half-finished, so the user can come
  back later). **No checking**: missing fields are fine.

### What you send

Only the fields of that section. You can send some or all of them. Fields you
leave out are not changed. To clear a field, send `null`.

Example: `PATCH /api/ncrs/12/sections/engineering`

```json
{
  "engDisposition": "Rework",
  "engOriginalRev": "B"
}
```

Fields for each section:

- `quality`: the fields listed under `POST /api/ncrs`.
- `engineering`: `engDisposition`, `engDispositionSteps`, `engCustomerNotify`,
  `engDrawingUpdate`, `engOriginalRev`, `engUpdatedRev`, `engRevisionDate`,
  `engEngineerUserId`, `engDate`.
- `purchasing`: every column of `NCRPurchasing` except `Id` and `purNCRId`
  (see docs/data-model.md). Only while the NCR is at the Purchasing stage
  (`Operations`); before that you get `400` *This NCR is not ready for
  Purchasing yet*.

The first time you save `engineering` or `purchasing`, the server creates the
section's row. After that it updates the same row.

### What comes back

`200`. `data` is the **whole NCR**, the same shape as `GET /api/ncrs/:id`.
Use it to refresh the page.

The server also adds an `Updated` row to the history, except while the NCR is
still a draft (`ncrIsDraft` is `1`): the `Draft saved` row from the first save
is enough. An Engineering save with `?draft=true` adds `Engineering draft saved`
instead of `Updated` (a Purchasing one adds `Purchasing draft saved`, a
Close-out one `Close-out draft saved`): that row
is what puts the NCR in the user's My drafts (`GET /api/ncrs?draft=all`) until
the section is submitted.

### Errors

For `quality`, you get `400` for any of the checks listed under
`POST /api/ncrs`, for example a blank `ncrDefectDescription` or
`ncrQuantityDefective` above `ncrQuantityReceived`:

```json
{ "ok": false, "errors": { "ncrDefectDescription": "Description of Defect is required" } }
```

For the draft sections, "no checking" means missing fields are allowed. The
server still refuses a save that the database cannot store. You get `400` when:

- a field does not belong to this section, for example `ncrSalesOrderNo` sent
  to `engineering`;
- a value has the wrong type, for example `"ncrQuantityReceived": "lots"` or
  `"engDate": "next week"`;
- a value is not in its list, for example `"engDisposition": "Fix it"`;
- you send `null` for a quality field. The quality columns are `NOT NULL`, so
  they cannot be cleared once the NCR exists;
- the NCR is `Closed`. Closed NCRs cannot be changed.

```json
{ "ok": false, "errors": { "engDisposition": "Disposition must be Use As Is, Repair, Rework or Scrap" } }
```

`404` if the NCR does not exist or the section name is not in the
[sections table](#sections).

---

## POST /api/ncrs/:id/sections/:section/submit

Finish a section. The server checks that every required field is filled in.
If anything is missing, it refuses and saves nothing. If everything is fine,
it saves the section and moves the NCR to the next stage.

### What you send

The same as `PATCH`: the fields of that section. Fields you leave out keep
what was saved before. The check runs on the **saved values combined with
what you sent**. If the user already saved half the section, you only need to
send the rest.

Example: `POST /api/ncrs/12/sections/engineering/submit`

```json
{
  "engDisposition": "Rework",
  "engDispositionSteps": "1. Plug and re-drill holes. 2. Re-inspect.",
  "engCustomerNotify": false,
  "engDrawingUpdate": false,
  "engEngineerUserId": 5,
  "engDate": "2026-09-30"
}
```

What the server checks for `engineering`:

| Field | Rule |
|---|---|
| `engDisposition` | Required. `Use As Is`, `Repair`, `Rework` or `Scrap`. |
| `engDispositionSteps` | Required when `engDisposition` is `Repair` or `Rework`. |
| `engEngineerUserId` | Required. Must be a real, active user. |
| `engDate` | Required. `YYYY-MM-DD`. |
| `engUpdatedRev` | Required when `engDrawingUpdate` is `true`. |
| `engCustomerNotify`, `engDrawingUpdate`, `engOriginalRev`, `engRevisionDate` | Optional. Must be the right type if sent. |

Example: `POST /api/ncrs/12/sections/purchasing/submit` (a supplier NCR)

```json
{
  "purDecision": "Return to Supplier (rework / replacement)",
  "purCARRaised": true,
  "purCARNumber": "CAR-0142",
  "purFollowUpRequired": false,
  "purReturnRequested": true,
  "purRMANumber": "RMA-5521",
  "purCarrierName": "Purolator",
  "purCarrierAccountNo": "448120",
  "purReplacementDate": "2026-12-15",
  "purCreditExpected": true,
  "purManagerUserId": 3,
  "purDate": "2026-12-02"
}
```

What the server checks for `purchasing` (the rules that need no database are
`validateSection("purchasing", data, { isWip })` in `server/lib/validation.js`
and `js/utils/validation.js`):

| Field | Rule |
|---|---|
| `purDecision` | Required. One of `GET /api/lookups` → `purchasingDecisions`. |
| `purCARRaised`, `purFollowUpRequired` | Required. `true` / `false`. |
| `purCARNumber` | Required when `purCARRaised` is `true`. 30 characters or fewer. |
| `purFollowUpType`, `purFollowUpDate` | Required when `purFollowUpRequired` is `true`. Type 100 characters or fewer. |
| `purReturnRequested` | Required on a `Supplier or Rec-Insp` NCR. |
| `purRMANumber`, `purCarrierName`, `purCarrierAccountNo` | Required when `purReturnRequested` is `true` (50, 100, 50 characters or fewer). |
| `purDisposeOnSite` | Cannot be `true` when `purReturnRequested` is `true`. |
| Every *Supplier return* field | Must be empty on a `WIP (Production Order)` NCR (it has no supplier). |
| `purManagerUserId` | Required. A real, active user. |
| `purDate` | Required. `YYYY-MM-DD`. `purFollowUpDate` and `purReplacementDate` too when sent. |
| `purSapReturnDone`, `purCreditExpected`, `purBillSupplier`, `purReplacementDate` | Optional. The right type if sent. |

Example: `POST /api/ncrs/12/sections/closeout/submit`

```json
{
  "cloReinspectAcceptable": true,
  "cloInspectorUserId": 1,
  "cloInspectDate": "2026-12-04"
}
```

What the server checks for `closeout` (`validateSection("closeout", data)`):

| Field | Rule |
|---|---|
| `cloReinspectAcceptable` | Required. `true` / `false`. |
| `cloInspectorUserId` | Required. A real, active user. |
| `cloInspectDate` | Required. `YYYY-MM-DD`. |

For `quality`, the checks are the table under `POST /api/ncrs`. Submitting
`quality` on a draft also sets `ncrIsDraft` to `0`.

What moves where:

| Section submitted | Stage before | Stage after |
|---|---|---|
| `quality` | `Quality` | `Engineering`, or `Operations` (Purchasing) if `ncrEngineeringRequired` is `false` |
| `engineering` | `Engineering` | `Operations` (Purchasing) |
| `purchasing` | `Operations` | `Quality Close-out` (stays **Active**) |
| `closeout` | `Quality Close-out` | stays `Quality Close-out`, and the NCR is **Closed** |

Submitting `closeout` closes the NCR in the same transaction (the same close
as `POST /api/ncrs/:id/close`). When `cloReinspectAcceptable` is `false` it is
closed **and replaced**: a new NCR is opened from its Quality fields at the
Quality stage, and the closed NCR's `ncrReplacementId` points at it.

### What comes back

`200`. `data` is the NCR row with the new `ncrStage`. For `closeout` it also
has `replacement`: `{ "Id": 31, "ncrNumber": "2026-031" }` when a new NCR was
opened, otherwise `null`.

The server adds a `Section completed` row to the history with
`hstFromStage` and `hstToStage` filled in (`hstToStage` is empty for
`closeout`), then for `closeout` the `Closed` row (`Closed: Re-inspection
failed` when replaced) and, when replaced, the new NCR's `Created` row.

### Errors

`400` with one entry per missing or wrong field. Nothing is saved.

```json
{
  "ok": false,
  "errors": {
    "engDispositionSteps": "Disposition steps are required for Repair or Rework",
    "engDate": "Date is required"
  }
}
```

`400` with `_form` if the NCR is not at this section's stage or is `Closed`:

```json
{ "ok": false, "errors": { "_form": "This NCR is with Purchasing, so the engineering section cannot be submitted" } }
```

`400` with `_form` if you submit `engineering` on an NCR where
`ncrEngineeringRequired` is `false`.

`404` if the NCR does not exist or the section name is not in the
[sections table](#sections).

---

## Attachments

Pictures and documents on an NCR (the `Attachment` table in data-model.md).
The files are stored in Vercel Blob; the database keeps one row per file.
Built in `server/routes/attachments.js` and `server/db/attachment-repo.js`.

An *attachment* object is always:

```json
{
  "Id": 9,
  "attNCRId": 12,
  "attType": "Picture",
  "attFileName": "plate-3.jpg",
  "attLocation": "https://….public.blob.vercel-storage.com/ncr-12/6f1c…e2.jpg",
  "attDescription": "Hole 3 mm off centre",
  "attUploadedByUserId": 2,
  "uploadedBy": { "Id": 2, "usrFirstName": "Sam", "usrLastName": "Lee" },
  "attUploadedDate": "2026-11-08T14:05:00.000Z"
}
```

- `attLocation` is the file's URL. Use it for `<img src>` or a download link.
- `attFileName` is the name the file had on the user's computer. **Show it,
  but never build a path or URL from it.** The server stores the file under
  a name it makes up: `ncr-<NCR Id>/<random>.<ext>`.
- `attType` is worked out by the server from the file (`Picture` or
  `Document`) or is `Video Link` when you send a link; you cannot choose it.
  For a video link `attLocation` is the link itself and `attFileName` is `null`.

### GET /api/ncrs/:id/attachments

`200`. `data` is an **array** of attachment objects, oldest first (`[]` when
there are none). `404` if the NCR does not exist.

### POST /api/ncrs/:id/attachments

Upload **one** file. This is the one endpoint that does **not** take JSON: the
body is the file itself, not a form.

| Part | What to send |
|---|---|
| Body | The file's bytes. |
| `Content-Type` header | The file's type, e.g. `image/jpeg`. `file.type` gives it. |
| `?fileName=` | Optional. The original name (`file.name`), URL-encoded, at most 255 characters. |
| `?attDescription=` | Optional. At most 255 characters. |

```js
const params = new URLSearchParams({ fileName: file.name, attDescription: "Hole 3 mm off centre" });
const response = await fetch(`/api/ncrs/12/attachments?${params}`, {
  method: "POST",
  headers: { "Content-Type": file.type },
  body: file,
});
```

Rules, checked **on the server** (check them in the browser too, so the user
hears sooner, but the server does not trust the browser):

- **Size:** 1 byte to **4 MB**. (Vercel refuses any request over 4.5 MB.)
- **Type:** JPEG, PNG, GIF, WebP, PDF, DOCX or XLSX. The server reads the file's
  contents to see what it really is; the extension does not count. The
  `Content-Type` you send must match (`file.type` gives it). SVG, HTML, old
  `.doc`/`.xls` and other files are refused.
- The NCR must exist and be `Active`.

**To add a video link instead**, send JSON (`Content-Type: application/json`),
no file:

```json
{ "attLocation": "https://youtu.be/abc123", "attDescription": "Walk-round video" }
```

`attLocation` is required, must start with `http://` or `https://` and be at
most 500 characters. `attDescription` is optional (255 characters). It returns
`201` with the same attachment object (`attType` is `Video Link`) and adds the
same history row. Errors use the keys `attLocation` and `attDescription`.

`201`. `data` is the new attachment object. The server also adds an
`Attachment added` history row and updates `ncrUpdatedAt` /
`ncrUpdatedByUserId`.

Errors (`400` unless noted). File problems use the key `file`:

```json
{ "ok": false, "errors": { "file": "The file must be 4 MB or smaller" } }
```

| Key | Message |
|---|---|
| `file` | `Choose a file to upload` (empty body) |
| `file` | `The file must be 4 MB or smaller` |
| `file` | `The file must be JPEG, PNG, GIF, WebP, PDF, DOCX or XLSX` |
| `attLocation` | `Enter a video link` / `The link must start with http:// or https://` (video link only) |
| `file` | `The file is PNG, but was sent as image/jpeg` (type header does not match the file) |
| `fileName` | `File name must be 255 characters or fewer` |
| `attDescription` | `Description must be 255 characters or fewer` |
| `_form` | `This NCR is Closed, so its attachments cannot be changed` |
| `_form` | `NCR 57 was not found` (`404`) |

### GET /api/ncrs/:id/attachments/:attachmentId/download

Sends the file as a download (`Content-Disposition: attachment`, original name
if there is one). For a video link it redirects (`302`) to the link. Returns a
JSON `404` if the NCR does not exist or the attachment is not on that NCR.
Works on `Closed` NCRs too.

### DELETE /api/ncrs/:id/attachments/:attachmentId

No body. Deletes the row and the file in Blob, adds an `Attachment removed`
history row and updates `ncrUpdatedAt` / `ncrUpdatedByUserId`.

`200`. `data` is the attachment that was removed.

`404` `{ "_form": "Attachment 9 was not found on NCR 12" }` if there is no
such attachment **on that NCR**. `400` with `_form` if the NCR is `Closed`.
`404` if the NCR does not exist.

---

## GET /api/lookups

Everything the dropdowns need, in one call. Call it once when the page loads.

### What you send

Nothing.

### What comes back

`200`. `data` is **one object** with a list for each dropdown. Suppliers and
users are sorted by name. Products are sorted by SAP number. Only active users
(`usrActive` is `true`) are included.

```json
{
  "ok": true,
  "data": {
    "suppliers": [
      { "Id": 3, "supName": "Acme Steel" },
      { "Id": 1, "supName": "Northern Castings" }
    ],
    "products": [
      { "Id": 7, "prodSAPNumber": "004512", "prodDescription": "Vibrating screen side plate" }
    ],
    "users": [
      {
        "Id": 5,
        "usrFirstName": "Priya",
        "usrLastName": "Shah",
        "usrEmail": "priya.shah@crossfire.example",
        "groups": ["Engineering"]
      },
      {
        "Id": 2,
        "usrFirstName": "Sam",
        "usrLastName": "Lee",
        "usrEmail": "sam.lee@crossfire.example",
        "groups": ["Quality", "Administrator"]
      }
    ],
    "processTypes": ["Supplier or Rec-Insp", "WIP (Production Order)"],
    "statuses": ["Active", "Closed"],
    "stages": ["Quality", "Engineering", "Operations"],
    "stageLabels": { "Quality": "Quality", "Engineering": "Engineering", "Operations": "Purchasing" },
    "dispositions": ["Use As Is", "Repair", "Rework", "Scrap"],
    "purchasingDecisions": ["Return to Supplier (rework / replacement)", "Rework In-House", "Scrap in House", "Defer for HBC Engineering Review"]
  }
}
```

To fill the "Quality Representative's Name" dropdown, show only users whose
`groups` contains `"Quality"`. For "Name of Engineer", show only
`"Engineering"`. For Purchasing's "Operations Manager", show `"Operations"` or
`"Procurement"`; for its "Inspector's Name", show `"Quality"`.

### Errors

None expected. `500` only if the server breaks.

---

## GET /api/stats

The numbers for the dashboard cards.

### What you send

Nothing.

### What comes back

`200`. `data` is **one object**. Archived NCRs (`ncrArchivedDate` is not
empty) are not counted.

```json
{
  "ok": true,
  "data": {
    "activeCount": 17,
    "closedCount": 31,
    "cancelledCount": 2,
    "byStage": {
      "Quality": 2,
      "Engineering": 9,
      "Operations": 4,
      "Procurement": 1,
      "Quality Close-out": 1
    },
    "averageTurnaroundDays": 6.1
  }
}
```

- `closedCount` leaves out cancelled NCRs; they are counted in `cancelledCount`
  only, so `activeCount + closedCount + cancelledCount` is every NCR.
- `byStage` counts **active** NCRs only, so its numbers add up to `activeCount`.
  Every stage is always included, even when its count is `0`.
- `averageTurnaroundDays` is the average of (closed date − `ncrCreatedAt`) in
  days, rounded to 1 decimal, over closed NCRs only. The closed date is the
  `hstTimestamp` of the history row where `hstToStatus` is `Closed`.
  Cancelled NCRs are left out (they were never finished).
  It is `null` when there are no closed NCRs yet (the page shows a dash).

### Errors

None expected. `500` only if the server breaks.

---

## GET /api/config

Settings the browser needs before anyone signs in, so it is open to signed-out
visitors. Read once per page by `isDemoMode()` in `js/services/auth-service.js`.

```json
{ "ok": true, "data": { "demoMode": true } }
```

`demoMode` turns on the floating **Demo** button (P3-8, #522): one-click
sign-in, switch user and Good / Bad quick fill on the NCR form.
It comes from `.env`: `true` only when `DEMO_MODE=true` (on Vercel, set
`DEMO_MODE` in the project's environment variables). Otherwise it is `false`
and none of the demo code is loaded.

---

## Prototype 2 additions (planned)

These do not exist yet. Each one has a GitHub issue in the Prototype 2
milestones. Build them as written here; if you need to change one, change this
file in the same pull request.

### Who is the current user

The server finds the current user in `server/lib/current-user.js`, in this order:

1. **A valid login session (issue #438).** The server reads the session cookie
   (see *Authentication* below) and uses that user for `ncrUpdatedByUserId`,
   `hstUserId` and `notCreatedByUserId`, and to check which section they may edit.
2. **The `X-Demo-User-Id` header (development only).** Used only when
   `ALLOW_DEMO_USER=true` (in `.env`, never on Vercel) and there is **no valid
   session**. The header must name an active user; otherwise it is ignored. The
   top bar keeps a **"Viewing as"** picker with one demo user per group
   (Quality, Engineering, Operations). The frontend keeps the chosen user's `Id`
   in `localStorage` and `js/services/api-client.js` sends it as the header
   `X-Demo-User-Id: 5`. The picker is hidden while someone is signed in.
3. **The fixed demo user (development only).** Also needs `ALLOW_DEMO_USER=true`.
   This is Sam Lee (Quality, `Id` 1). With `ALLOW_DEMO_USER` off and no session,
   there is no current user.

`GET /api/lookups` already lists each user's groups, so the picker and the
"Name of Engineer" dropdown can be filtered by group (check the exact shape in
`server/db/lookup-repo.js`), for example:

```json
{ "Id": 5, "usrFirstName": "Priya", "usrLastName": "Shah", "groups": ["Engineering"] }
```

### Authentication

Four endpoints from issue #438, plus `POST /api/auth/set-password` from P3-6
(#520). All use the normal `{ ok, data }` / `{ ok, errors }`
shapes. The session is a random token in the cookie `ncr_session`
(`httpOnly`, `SameSite=Lax`, `Path=/`, 8 hours, plus `Secure` in production).
Passwords are hashed with `crypto.scrypt` and a random salt (see
`User.usrPasswordHash` in the data model). **Never** put a password, hash or
token in a response, a log line or the history.

A *user* object is always:

```json
{ "Id": 5, "usrFirstName": "Priya", "usrLastName": "Shah", "usrEmail": "priya@crossfire.example", "usrMustChangePassword": 0, "groups": ["Engineering"] }
```

`usrMustChangePassword` is `1` while the user is signing in with a temporary
password from an Administrator (see *Users* below), `0` otherwise.

#### POST /api/auth/register

Send `{ "usrFirstName", "usrLastName", "usrEmail", "password", "confirmPassword" }`.
Rules: names required (max 50); email required, valid, max 100, not already used
(compared without caring about upper/lower case); password 8–72 characters;
`confirmPassword` must match. Creates the user with `usrActive = 1` and **no
group** (read-only), starts a session, and answers `201` with
`{ "ok": true, "data": { "user": { … } } }`.
Errors `400` with field keys (`usrEmail: "That email is already registered"`,
`password`, `confirmPassword`, …).

#### POST /api/auth/login

Send `{ "usrEmail", "password" }`. On success starts a session and answers `200`
with `{ "user": { … } }`. A wrong email, a wrong password, a user without a
password or an inactive user all give the **same** `401`
`{ "_form": "Email or password is wrong" }`, so the response does not say which
emails exist. After 5 failed tries for one email in 15 minutes, answer `429`
`{ "_form": "Too many tries. Wait a few minutes." }`.

#### POST /api/auth/logout

No body. Deletes the session row and clears the cookie. Always `200`
`{ "data": {} }`, even when nobody was signed in.

#### GET /api/auth/me

`200` with `{ "user": { … } }` when the cookie holds a valid, unexpired session
of an active user. `401` `{ "_form": "Not signed in" }` otherwise. The frontend
calls this on every page load to fill the top bar.

#### POST /api/auth/set-password

P3-6. The signed-in user chooses their own password. Send
`{ "password", "confirmPassword" }`. Rules: password 8–72 characters;
`confirmPassword` must match. Saves the new hash, sets
`usrMustChangePassword = 0`, keeps the current session, and answers `200` with
`{ "user": { … } }`.
Errors: `401` `{ "_form": "Not signed in" }` without a session (the demo header
does not count); `400` with `password` / `confirmPassword` keys.

The frontend sends anyone with `usrMustChangePassword = 1` to
`/pages/set-password.html` from every page (`js/app.js`) until this succeeds.

#### Who must be signed in

Every `/api/` endpoint except `/api/auth/*` and `/api/health` needs a session,
or (only when `ALLOW_DEMO_USER=true`, development) the demo header. Otherwise
`401`. The rules live in `server/lib/access.js`:

| Who | What they get |
|---|---|
| Signed in with a temporary password (`usrMustChangePassword = 1`) | `403` `{ "_form": "Set your password first" }` on everything outside `/api/auth/*` |
| In no group | `403` `{ "_form": "You have read-only access" }` on any write |
| Not an Administrator | `403` `{ "_form": "You do not have access to this" }` on any `/api/users` request |

### Users

P3-6 (#520). The Users page (`/pages/users.html`). **Administrators only**:
everyone else gets `403` (see *Who must be signed in*). Code:
`server/routes/users.js`. **Never** put a password or hash in a response or a
log line.

Each endpoint answers with a *user* object (as in *Authentication*) plus
`usrActive`:

```json
{ "Id": 5, "usrFirstName": "Priya", "usrLastName": "Shah", "usrEmail": "priya@crossfire.example", "usrMustChangePassword": 0, "groups": ["Engineering"], "usrActive": 1 }
```

`groups` is a list of names from `Quality`, `Engineering`, `Operations`,
`Procurement`, `Administrator` (`GROUPS` in `server/lib/access.js`), each at
most once. An empty list means read-only. One person can be in several groups.

An Administrator **cannot** remove their own `Administrator` group, turn off
their own account, or reset their own password. Another Administrator has to do
it. So there is always at least one Administrator.

#### GET /api/users

Every user, turned-off ones too, sorted by last name then first name.
`200` with a list of users.

#### POST /api/users

Adds a user. Send
`{ "usrFirstName", "usrLastName", "usrEmail", "groups", "password" }`.
Rules: the same name and email rules as register (email not already used,
ignoring upper/lower case); `groups` a valid list (may be empty); `password` is
the **temporary** password, 8–72 characters, typed once. The user is created
active, with `usrMustChangePassword = 1`, so they must choose their own
password the first time they sign in. Answers `201` with the new user.

Errors `400` with field keys, for example:

| Key | Message |
|---|---|
| `usrEmail` | `That email is already registered` |
| `groups` | `Groups must be a list` · `Each group must be one of: Quality, Engineering, Operations, Procurement, Administrator` · `A group is listed twice` |
| `password` | `Password is required` · `Password must be 8 to 72 characters` |

#### PATCH /api/users/:id

Changes a user's groups, turns the account on or off, or both. Send
`{ "groups": [ … ] }`, `{ "usrActive": 0 | 1 }` or both. `groups` replaces the
user's groups completely. Turning an account off (`usrActive: 0`) also signs the
user out everywhere; they cannot sign in until it is turned back on. Group
changes take effect on the user's next request (no new sign-in needed).
Answers `200` with the updated user.

Errors:

| Code | Body | When |
|---|---|---|
| `400` | `{ "_form": "Send groups, usrActive or both" }` | Neither was sent |
| `400` | `{ "groups": … }` | Not a valid list (messages as above) |
| `400` | `{ "usrActive": "usrActive must be 0 or 1" }` | |
| `400` | `{ "groups": "You cannot remove your own Administrator group. Ask another Administrator." }` | Editing yourself without `Administrator` |
| `400` | `{ "usrActive": "You cannot turn off your own account. Ask another Administrator." }` | |
| `404` | `{ "_form": "User 99 was not found" }` | |

#### POST /api/users/:id/reset-password

Gives the user a new temporary password. Send `{ "password" }` (8–72
characters; the Users page generates one). Sets `usrMustChangePassword = 1` and
signs the user out everywhere. Answers `200` with the updated user. The page
shows the temporary password once, so the Administrator can pass it on; only
the hash is stored.

Errors: `400` `{ "password": … }`; `400`
`{ "_form": "You cannot reset your own password here. Ask another Administrator." }`
for your own account; `404` as above.

### GET /api/notifications

Notices for one group, newest first.

| Filter | Example | What it does |
|---|---|---|
| `group` | `?group=Engineering` | Required. One of the `grpName` values. |
| `unread` | `?unread=true` | Only notices with no `notReadAt`. |

```json
{
  "ok": true,
  "data": [
    {
      "Id": 31,
      "notType": "Section ready",
      "notMessage": "NCR 2026-012 is ready for Engineering",
      "notCreatedAt": "2026-10-29T14:05:00Z",
      "notReadAt": null,
      "ncr": { "Id": 12, "ncrNumber": "2026-012" },
      "createdBy": { "Id": 2, "usrFirstName": "Sam", "usrLastName": "Lee" }
    }
  ]
}
```

`400` if `group` is missing or not a group name.

### PATCH /api/notifications/:id/read

Marks one notice read. No body. `200` with the notice. `404` if it does not exist.

### When notices are made

`POST /api/ncrs/:id/sections/:section/submit` adds a notice in the same
transaction as the history row, one for **each group** of the stage
(`STAGE_GROUPS` in `server/lib/workflow.js`; Purchasing is both `Operations`
and `Procurement`):

| Section submitted | Notice goes to | Type | Message |
|---|---|---|---|
| `quality` (Engineering required) | `Engineering` | `Section ready` | `NCR 2026-012 is ready for Engineering` |
| `quality` (Engineering not required) | `Operations`, `Procurement` | `Section ready` | `NCR 2026-012 is ready for Purchasing` |
| `engineering` | `Operations`, `Procurement` | `Section ready` | `NCR 2026-012 is ready for Purchasing (Engineering: Rework)` |
| `purchasing` | `Quality` | `Section ready` | `NCR 2026-012 is ready for Close-out` |
| `closeout` (re-inspection acceptable) | `Quality` | `Closed` | `NCR 2026-012 was closed at Close-out` |
| `closeout` (re-inspection failed) | `Quality` | `Closed` | `NCR 2026-012 failed re-inspection. Start NCR 2026-031` |

`PATCH` (drafts and edits) never makes a notice.

### Emails

P3-7. Every notice above is also emailed to **every active member** of its
group, after the transaction has committed (`server/lib/notify.js`:
`notifyGroup` saves the notice, `sendNoticeEmails` sends after the commit).
Someone in both `Operations` and `Procurement` gets one email, not two.
`POST /api/users` also emails the new person (subject `Your Fire-NCR account`;
never the temporary password).

- **A failed email never fails the request.** The NCR is still saved, the
  bell still shows the notice, and the failure goes to the server log and to
  `email_log` with `emlStatus` `failed`. A mail server that does not answer
  counts as failed after 10 seconds.
- With Gmail set and no `EMAIL_REDIRECT_TO`, an email to a seeded
  `@firencr.com` address is not sent and is logged as `failed`.
- Subject is the notice without the detail, e.g. `NCR 2026-012 is ready for
  Purchasing`. The body adds the supplier, quantity and item, the detail line
  (`Engineering: Rework.`), a link to `APP_URL` + `/pages/ncr-edit.html?id=12`
  (a closed NCR links to its details page; a failed re-inspection links to the
  new NCR) and `You get this email because you are in the Operations group.`
- One HTML template for every email, in the Crossfire colours, with a plain
  text copy (`server/lib/email.js`). The paths are written once there.
- `EMAIL_REDIRECT_TO` set: every email goes to that one inbox instead, with a
  "Demo copy. This email was meant for ..." line on top. `email_log.emlTo`
  still says who it was meant for.

### GET /api/email-log

P3-7. The last 50 emails, newest first, for the Users page **Email log** tab.
**Administrators only** (`ROLE_RULES`); everyone else gets `403`
`You do not have access to this`. Code: `server/routes/email-log.js`.

```json
{
  "ok": true,
  "data": [
    {
      "Id": 7,
      "emlNotificationId": 41,
      "emlTo": "dana@firencr.com",
      "emlSubject": "NCR 2026-012 is ready for Purchasing",
      "emlStatus": "sent",
      "emlPreviewUrl": "https://ethereal.email/message/ZmlyZS1uY3I...",
      "emlError": null,
      "emlCreatedAt": "2026-12-15T14:05:00.000Z"
    }
  ]
}
```

`emlNotificationId` is `null` for an email that is not about a notice (a new
account). `emlPreviewUrl` is only there when the email went to Ethereal (no
Gmail account set); `emlError` only when `emlStatus` is `failed`.

### POST /api/ncrs/:id/close

Closes an Active NCR, and optionally starts a new one from it. This answers
open question 2.

```json
{ "replace": true, "reason": "Re-inspection failed" }
```

- Sets `ncrStatus` to `Closed` and adds a `Closed` history row
  (`hstFromStatus` `Active`, `hstToStatus` `Closed`).
- When `replace` is `true`: creates a new NCR with a new `ncrNumber`, copies
  the Quality fields (process type, supplier, product, PO, sales order,
  quantities, defect description, ISO document, item marked, engineering
  required, and the Quality inspector and date), sets the old NCR's `ncrReplacementId` to
  the new `Id`, and adds a `Created` history row on the new NCR at the
  `Quality` stage.
- `reason` is optional text, stored in the history action, e.g.
  `Closed: Re-inspection failed`.

`200`. `data` is `{ "closed": <whole old NCR>, "replacement": <whole new NCR or null> }`.

`400` with `_form` if the NCR is already `Closed` or `Cancelled`, or is still a
draft (delete drafts instead). `400` with `replace` or `reason` if they are the
wrong type or `reason` is over 42 characters. `404` if it does not exist.

### POST /api/ncrs/:id/cancel

Cancels an Active NCR (#478 B23, feedback: *only an admin can change the status
to "Cancelled"*). **Administrators only.** This is option B from #449 D18
question 7: there is still no third status. A cancelled NCR is `Closed` with
`ncrCancelReason` set, and `displayStatus` reads `Cancelled`.

```json
{ "reason": "Duplicate of NCR 2026-022, raised twice by mistake." }
```

- `reason` is required, 10 to 500 characters after trimming. It is kept whole
  in `ncrCancelReason`.
- Sets `ncrStatus` to `Closed` and `ncrCancelReason`, and adds a history row
  whose `hstAction` is `Cancelled: ` plus the reason, shortened with `…` to fit
  50 characters (`hstFromStage` the stage it stopped at, `hstFromStatus`
  `Active`, `hstToStatus` `Closed`). The full reason is in `ncrCancelReason`.
  The stage does not move. No notification is sent.
- After that the NCR cannot be saved, submitted, closed or have its
  attachments changed, the same as a Closed NCR (the `_form` message says
  *Cancelled*).

`200`. `data` is the whole NCR, the same shape as `GET /api/ncrs/:id`.

| Code | When |
|---|---|
| `403` | The user is not in the Administrator group: `_form` is `Only an administrator can cancel an NCR`. |
| `400` | `reason` missing, not text, under 10 or over 500 characters (`reason`). |
| `400` | The NCR is a draft (delete it instead), already `Closed`, or already `Cancelled` (`_form`). |
| `404` | The NCR does not exist. |

### Report page

No new endpoint. `pages/ncr-report.html?id=12` calls `GET /api/ncrs/:id` and
lays out the Quality and Engineering portions like form OPS-00011. *Save as
PDF* uses the browser's print dialog (`window.print()` with `css/print.css`),
so no PDF library is needed. It also calls `GET /api/ncrs/:id/attachments` and
adds extra pages with the pictures themselves and a QR code of the `attLocation` of every
other file or video link (the stored file's public address, so it opens without signing in). Storing generated PDFs (`NCRReport`) is
Prototype 3.

---

## Open questions

Answer these in the group chat, then update this file.

1. **Who is the current user?** The server needs to know who is saving so it
   can fill in `ncrCreatedByUserId`, `ncrUpdatedByUserId` and `hstUserId`, and
   so it can check that people edit only their own group's section. Prototype 1
   has no login yet. Until it does, the server uses one fixed demo user. Is
   that acceptable?
   **Prototype 2 answer:** yes, plus the "Viewing as" demo picker above. This
   is now only the fallback: login and register (issue #438) is also in
   Prototype 2, so a signed-in user replaces the demo user.
2. **Closing an NCR.** Prototype 1 has no endpoint to close an NCR, because the
   close-out section is built in a later sprint. Do we need a temporary one
   for the demo?
   **Prototype 2 answer:** yes, the brief asks for it. See
   `POST /api/ncrs/:id/close` above.
