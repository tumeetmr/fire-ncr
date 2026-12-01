/* Fills an NCR report (the details page's Report tab and pages/ncr-report.html)
   from an NCR the API returned. The markup says where each value goes:
     <dd data-report-field="ncrSalesOrderNo">—</dd>            the value as text
     <p data-report-choice="engDisposition"></p>               options come from field lists
   Every key below can be used on any report page; a page only shows the ones it has. */
import { formatDate, formatUserName, yesNo, productLabel, supplierLabel } from "../utils/formatters.js";
import { ENGINEERING_FIELDS, ENGINEERING_GROUPS, PURCHASING_FIELDS, PURCHASING_GROUPS, QUALITY_FIELDS } from "../utils/ncr-fields.js";
import { isWip } from "../utils/workflow.js";

const EMPTY = "Not provided";

const dateOrNull = (iso) => iso && formatDate(iso);
const USER_FIELDS = {
    engEngineerUserId: "engineerUser",
    purManagerUserId: "managerUser",
    purInspectorUserId: "inspectorUser"
};
const ALL_FIELDS = [...QUALITY_FIELDS, ...ENGINEERING_FIELDS, ...PURCHASING_FIELDS];
const FIELD_BY_NAME = new Map(ALL_FIELDS.map((field) => [field.name, field]));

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
        supplier: supplierLabel(ncr),
        item: productLabel(ncr.product),
        ncrPOProductionNo: ncr.ncrPOProductionNo,
        ncrSalesOrderNo: ncr.ncrSalesOrderNo,
        ncrQualityDate: dateOrNull(ncr.ncrQualityDate),
        ncrDefectDescription: ncr.ncrDefectDescription,
        ncrQuantityReceived: ncr.ncrQuantityReceived,
        ncrQuantityDefective: ncr.ncrQuantityDefective,
        ncrItemMarked: yesNo(ncr.ncrItemMarked),
        ncrEngineeringRequired: yesNo(ncr.ncrEngineeringRequired),
        qualityUser: formatUserName(ncr.qualityUser)
    };
}

function choiceSelected(option, value) {
    if (option.value === "true") return value === true || value === 1 || value === "1" || value === "true" || value === "Yes";
    if (option.value === "false") return value === false || value === 0 || value === "0" || value === "false" || value === "No";
    return option.value === value || option.label === value;
}

function renderChoice(field, value) {
    const choices = document.createElement("dd");
    fillChoice(choices, field, value);
    return choices;
}

function fillChoice(choices, field, value) {
    choices.className = "report-page__choices";
    const options = [];
    for (const option of field.options ?? []) {
        const selected = choiceSelected(option, value);
        const item = document.createElement("span");
        item.dataset.value = option.value;
        item.textContent = `${selected ? "☒" : "☐"} ${option.label}`;
        item.classList.toggle("is-selected", selected);
        options.push(item);
    }
    choices.replaceChildren(...options);
}

function fieldValue(field, record) {
    const key = USER_FIELDS[field.name] ?? field.name;
    const value = record?.[key];
    if (value === null || value === undefined || value === "") return null;
    if (field.type === "date") return formatDate(value);
    if (USER_FIELDS[field.name]) return formatUserName(value);
    return value;
}

export function renderSectionFacts(fields, record) {
    const facts = document.createElement("dl");
    facts.className = "report-page__facts report-page__facts--form";

    for (const field of fields) {
        const row = document.createElement("div");
        if (field.name === "engDispositionSteps") row.classList.add("report-page__fact--full");
        const label = document.createElement("dt");
        label.textContent = field.label;
        row.append(label);

        const value = fieldValue(field, record);
        if (field.type === "choice") {
            row.append(renderChoice(field, value));
        } else {
            const detail = document.createElement("dd");
            if (field.name === "engDispositionSteps") detail.classList.add("report-page__description");
            detail.textContent = value === null ? EMPTY : String(value);
            row.append(detail);
        }
        facts.append(row);
    }

    return facts;
}

function fillReportBox(box, fields, groupKey, record, groups, notApplicableText = null) {
    const group = groups.find((item) => item.key === groupKey);
    box.classList.add("report-page__box");
    box.hidden = false;
    const title = document.createElement("h4");
    title.className = "report-page__box-title";
    title.textContent = group.legend;
    const contents = [title];

    if (notApplicableText) {
        const note = document.createElement("p");
        note.className = "report-page__not-required";
        note.textContent = notApplicableText;
        contents.push(note);
    } else {
        contents.push(renderSectionFacts(fields.filter((field) => field.group === groupKey), record));
    }
    box.replaceChildren(...contents);
}

function renderReportBoxes(root, selector, fields, groups, record, ncr, { supplierOnly = false } = {}) {
    for (const box of root.querySelectorAll(selector)) {
        const groupKey = box.dataset.reportGroup;
        const notApplicable = supplierOnly && groupKey === "return" && isWip(ncr)
            ? "Supplier return: not applicable (WIP)"
            : null;
        fillReportBox(box, fields, groupKey, record, groups, notApplicable);
    }
}

export function fillReport(root, ncr) {
    const values = fieldValues(ncr);

    for (const element of root.querySelectorAll("[data-report-field]")) {
        const value = values[element.dataset.reportField];
        element.textContent = value === null || value === undefined || value === "" ? EMPTY : String(value);
    }

    for (const group of root.querySelectorAll("[data-report-choice]")) {
        const field = FIELD_BY_NAME.get(group.dataset.reportChoice);
        const selected = values[group.dataset.reportChoice] ?? ncr.engineering?.[group.dataset.reportChoice];
        fillChoice(group, field, selected);
    }

    if (ncr.engineering) {
        renderReportBoxes(root, "[data-engineering-box]", ENGINEERING_FIELDS, ENGINEERING_GROUPS, ncr.engineering, ncr);
    }

    if (ncr.purchasing) {
        renderReportBoxes(root, "[data-purchasing-box]", PURCHASING_FIELDS, PURCHASING_GROUPS, ncr.purchasing, ncr, { supplierOnly: true });
    } else {
        root.querySelectorAll("[data-purchasing-box]").forEach((box) => {
            if (box.dataset.reportGroup === "return" && isWip(ncr)) {
                fillReportBox(
                    box,
                    PURCHASING_FIELDS,
                    "return",
                    {},
                    PURCHASING_GROUPS,
                    "Supplier return: not applicable (WIP)"
                );
            } else {
                box.hidden = true;
            }
        });
    }

    const replacedBy = root.querySelector("[data-report-replaced-by]");
    if (replacedBy) {
        if (ncr.ncrStatus === "Closed" && ncr.replacement?.ncrNumber) {
            replacedBy.textContent = `Replaced by NCR ${ncr.replacement.ncrNumber}`;
            replacedBy.hidden = false;
        } else {
            replacedBy.hidden = true;
        }
    }
}
