/* Fills an NCR report (the details page's Report tab and pages/ncr-report.html)
   from an NCR the API returned. The markup says where each value goes:
     <dd data-report-field="ncrSalesOrderNo">—</dd>            the value as text
     <p data-report-choice="engDisposition">                    one tick box per option
         <span data-value="Repair"></span><span data-value="Scrap"></span>
     </p>
   Every key below can be used on any report page; a page only shows the ones it has. */
import { formatDate, formatUserName, yesNo, productLabel, supplierLabel } from "../utils/formatters.js";

const EMPTY = "Not provided";

const dateOrNull = (iso) => iso && formatDate(iso);

function fieldValues(ncr) {
    const iso = ncr.isoDocument ?? {};
    const eng = ncr.engineering ?? {};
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
        qualityUser: formatUserName(ncr.qualityUser),
        engineerUser: eng.engineerUser && formatUserName(eng.engineerUser),
        engDate: dateOrNull(eng.engDate),
        engDisposition: eng.engDisposition,
        engDispositionSteps: eng.engDispositionSteps,
        engCustomerNotify: yesNo(eng.engCustomerNotify),
        engDrawingUpdate: yesNo(eng.engDrawingUpdate),
        engOriginalRev: eng.engOriginalRev,
        engUpdatedRev: eng.engUpdatedRev,
        engRevisionDate: dateOrNull(eng.engRevisionDate)
    };
}

export function fillReport(root, ncr) {
    const values = fieldValues(ncr);

    for (const element of root.querySelectorAll("[data-report-field]")) {
        const value = values[element.dataset.reportField];
        element.textContent = value === null || value === undefined || value === "" ? EMPTY : String(value);
    }

    for (const group of root.querySelectorAll("[data-report-choice]")) {
        const chosen = values[group.dataset.reportChoice];
        for (const option of group.querySelectorAll("[data-value]")) {
            const selected = option.dataset.value === chosen;
            option.textContent = `${selected ? "☒" : "☐"} ${option.dataset.value}`;
            option.classList.toggle("is-selected", selected);
        }
    }
}
