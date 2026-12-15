/* Fills an NCR report (built by js/components/report-pages.js) from an NCR the API returned. The markup says where each value goes:
     <dd data-report-field="ncrSalesOrderNo">—</dd>                    the value as text
     <dd data-report-choice="ncrItemMarked"></dd>                       one tick box per option of that field
     <section data-engineering-box data-report-group="engineer">        one box of a section, built from its field list
     <time data-report-printed-date></time>                             today's date (fillPrintedDate)
   Every key below can be used on any report page; a page only shows the ones it has. */
import { el } from "../utils/dom.js";
import { formatDate, formatUserName, yesNo, productLabel, supplierLabel, isoDay } from "../utils/formatters.js";
import {
    QUALITY_FIELDS, ENGINEERING_FIELDS, ENGINEERING_GROUPS, PURCHASING_FIELDS, PURCHASING_GROUPS,
    CLOSEOUT_FIELDS, CLOSEOUT_GROUPS, PICKER_RECORDS
} from "../utils/ncr-fields.js";
import { isWip } from "../utils/workflow.js";

const EMPTY = "Not provided";

// How wide a section's field is on the page: half by default, long text always the full width
const FULL_WIDTH = new Set(["engDisposition", "purDecision"]);
const THIRD_WIDTH = new Set([
    "engOriginalRev", "engUpdatedRev", "engRevisionDate",
    "purFollowUpRequired", "purFollowUpType", "purFollowUpDate",
    ...PURCHASING_FIELDS.filter((field) => field.group === "return").map((field) => field.name),
    ...CLOSEOUT_FIELDS.map((field) => field.name)
]);

function widthClass(field) {
    if (field.type === "textarea" || FULL_WIDTH.has(field.name)) return "report-page__fact--full";
    return THIRD_WIDTH.has(field.name) ? "report-page__fact--third" : "";
}

const dateOrNull = (iso) => iso && formatDate(iso);
const isBlank = (value) => value === null || value === undefined || value === "";

const QUALITY_FIELD_BY_NAME = new Map(QUALITY_FIELDS.map((field) => [field.name, field]));

function fieldValues(ncr) {
    const iso = ncr.isoDocument ?? {};
    return {
        isoDocumentNo: iso.isoDocumentNo,
        isoTitle: iso.isoTitle,
        isoRevisionNo: iso.isoRevisionNo,
        isoDocumentDate: dateOrNull(iso.isoDocumentDate),
        isoRevisionDate: dateOrNull(iso.isoRevisionDate),
        isoApprovedBy: iso.isoApprovedBy,
        ncrNumber: ncr.ncrNumber,
        ncrStatus: ncr.ncrStatus,
        ncrStage: ncr.ncrStage,
        ncrProcessType: ncr.ncrProcessType,
        // A draft can have no supplier yet, which is not the same as a WIP NCR
        supplier: ncr.supplier || isWip(ncr) ? supplierLabel(ncr) : null,
        item: productLabel(ncr.product),
        ncrPOProductionNo: ncr.ncrPOProductionNo,
        ncrSalesOrderNo: ncr.ncrSalesOrderNo,
        ncrQualityDate: dateOrNull(ncr.ncrQualityDate),
        ncrDefectDescription: ncr.ncrDefectDescription,
        ncrQuantityReceived: ncr.ncrQuantityReceived,
        ncrQuantityDefective: ncr.ncrQuantityDefective,
        ncrItemMarked: yesNo(ncr.ncrItemMarked),
        ncrEngineeringRequired: yesNo(ncr.ncrEngineeringRequired),
        qualityUser: ncr.qualityUser && formatUserName(ncr.qualityUser)
    };
}

// A yes/no answer is saved as 1 / 0 (or true / false), so it is compared as the words Yes / No
function isChosen(option, value) {
    if (isBlank(value)) return false;
    const isYesNo = option.value === "true" || option.value === "false";
    return isYesNo ? yesNo(value) === option.label : option.value === value;
}

// One "☒ Rework" / "☐ Scrap" tick box per option of a choice field
function fillChoice(target, field, value) {
    target.classList.add("report-page__choices");
    target.replaceChildren(...field.options.map((option) => {
        const chosen = isChosen(option, value);
        const box = el("span", chosen ? "is-selected" : "", `${chosen ? "☒" : "☐"} ${option.label}`);
        box.dataset.value = option.value;
        return box;
    }));
}

// A saved value as text: the person's name for a picker, a formatted date, or the value itself
function factText(field, record) {
    if (PICKER_RECORDS[field.name]) {
        const person = record[PICKER_RECORDS[field.name]];
        return person ? formatUserName(person) : null;
    }
    const value = record[field.name];
    if (isBlank(value)) return null;
    return field.type === "date" ? formatDate(value) : String(value);
}

// The paper-form layout of a section's fields: tick boxes for choices, text for the rest
function renderReportFacts(fields, record) {
    const facts = el("dl", "report-page__facts report-page__facts--form");
    for (const field of fields) {
        const row = el("div", widthClass(field));
        const detail = el("dd", field.type === "textarea" ? "report-page__long-text" : "");
        if (field.type === "choice") {
            fillChoice(detail, field, record[field.name]);
        } else {
            detail.textContent = factText(field, record) ?? EMPTY;
        }
        row.append(el("dt", "", field.label), detail);
        facts.append(row);
    }
    return facts;
}

// Fills each box of a section (data-report-group names its group). A box only used on a
// Supplier NCR says "not applicable" on a WIP NCR; a section not saved yet hides its boxes.
function fillSectionBoxes(root, selector, groups, fields, record, ncr) {
    for (const box of root.querySelectorAll(selector)) {
        const group = groups.find((item) => item.key === box.dataset.reportGroup);
        const notApplicable = Boolean(group.supplierOnly) && isWip(ncr);
        box.hidden = !record && !notApplicable;
        if (box.hidden) continue;

        const body = notApplicable
            ? el("p", "report-page__not-required", `${group.legend}: not applicable (WIP)`)
            : renderReportFacts(fields.filter((field) => field.group === group.key), record);
        box.classList.add("report-page__box");
        box.replaceChildren(el("h4", "report-page__box-title", group.legend), body);
    }
}

// "Replaced by NCR 2026-031" on an NCR that was closed because it failed re-inspection
function fillReplacedBy(root, ncr) {
    const note = root.querySelector("[data-report-replaced-by]");
    if (!note) return;
    const number = ncr.ncrStatus === "Closed" ? ncr.replacement?.ncrNumber : null;
    note.textContent = number ? `Replaced by NCR ${number}` : "";
    note.hidden = !number;
}

// The "Printed 2026-12-06" date in each page footer
export function fillPrintedDate(root) {
    const printed = isoDay();
    for (const date of root.querySelectorAll("[data-report-printed-date]")) {
        date.dateTime = printed;
        date.textContent = printed;
    }
}

export function fillReport(root, ncr) {
    const values = fieldValues(ncr);

    for (const element of root.querySelectorAll("[data-report-field]")) {
        const value = values[element.dataset.reportField];
        element.textContent = isBlank(value) ? EMPTY : String(value);
    }

    for (const target of root.querySelectorAll("[data-report-choice]")) {
        const name = target.dataset.reportChoice;
        fillChoice(target, QUALITY_FIELD_BY_NAME.get(name), ncr[name]);
    }

    fillSectionBoxes(root, "[data-engineering-box]", ENGINEERING_GROUPS, ENGINEERING_FIELDS, ncr.engineering, ncr);
    fillSectionBoxes(root, "[data-purchasing-box]", PURCHASING_GROUPS, PURCHASING_FIELDS, ncr.purchasing, ncr);
    fillSectionBoxes(root, "[data-closeout-box]", CLOSEOUT_GROUPS, CLOSEOUT_FIELDS, ncr.closeout, ncr);
    fillReplacedBy(root, ncr);
    fillPrintedDate(root);
}
