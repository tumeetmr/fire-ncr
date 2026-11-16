import { getNcrById } from "../services/ncr-service.js";
import { formatDate, formatUserName } from "../utils/formatters.js";
import { initReportPreviews } from "../components/report-preview.js";

const params = new URLSearchParams(window.location.search);
const id = params.get("id");
const loading = document.querySelector("#report-loading");
const error = document.querySelector("#report-error");
const content = document.querySelector("[data-report-content]");
const preview = document.querySelector("[data-report-preview]");

function showError(message) {
    loading.hidden = true;
    error.textContent = message;
    error.hidden = false;
}

function setValue(field, value) {
    document.querySelectorAll(`[data-report-field="${field}"]`).forEach(element => {
        element.textContent = value === null || value === undefined || value === ""
            ? "Not provided"
            : String(value);
    });
}

function setChoice(field, selectedValue) {
    document.querySelectorAll(`[data-report-choice="${field}"] [data-value]`).forEach(option => {
        const selected = option.dataset.value === selectedValue;
        option.textContent = `${selected ? "☒" : "☐"} ${option.dataset.value}`;
        option.classList.toggle("is-selected", selected);
    });
}

function reportFileName(ncr) {
    const supplier = (ncr.supplier?.supName || "").replace(/[\\/:*?"<>|]/g, "").trim();
    return supplier ? `${ncr.ncrNumber} ${supplier}` : ncr.ncrNumber;
}

async function loadReport() {
    if (!id || !/^[1-9]\d*$/.test(id)) {
        showError("A valid NCR ID was not provided in the URL.");
        return;
    }

    try {
        const result = await getNcrById(id);
        if (!result.ok || !result.data) {
            showError(Object.values(result.errors || {}).join(" ") || "The NCR report could not be loaded.");
            return;
        }

        const ncr = result.data;
        const supplier = ncr.supplier?.supName;
        const fileName = reportFileName(ncr);

        setValue("isoDocumentNo", ncr.isoDocument?.isoDocumentNo);
        setValue("isoTitle", ncr.isoDocument?.isoTitle);
        setValue("isoRevisionNo", ncr.isoDocument?.isoRevisionNo);
        setValue("isoDocumentDate", ncr.isoDocument?.isoDocumentDate && formatDate(ncr.isoDocument.isoDocumentDate));
        setValue("isoRevisionDate", ncr.isoDocument?.isoRevisionDate && formatDate(ncr.isoDocument.isoRevisionDate));
        setValue("isoApprovedBy", ncr.isoDocument?.isoApprovedBy);
        setValue("ncrNumber", ncr.ncrNumber);
        setChoice("ncrProcessType", ncr.ncrProcessType);
        setValue("supplier", supplier || "Not applicable (WIP)");
        setValue("ncrPOProductionNo", ncr.ncrPOProductionNo);
        setValue("ncrSalesOrderNo", ncr.ncrSalesOrderNo);
        setValue("item", ncr.product
            ? `${ncr.product.prodSAPNumber} — ${ncr.product.prodDescription}`
            : null);
        setValue("ncrQuantityReceived", ncr.ncrQuantityReceived);
        setValue("ncrQuantityDefective", ncr.ncrQuantityDefective);
        setValue("ncrDefectDescription", ncr.ncrDefectDescription);
        setChoice("ncrItemMarked", Number(ncr.ncrItemMarked) === 1 ? "Yes" : "No");
        setChoice("ncrEngineeringRequired", Number(ncr.ncrEngineeringRequired) === 1 ? "Yes" : "No");
        setValue("qualityUser", formatUserName(ncr.qualityUser));
        setValue("ncrQualityDate", ncr.ncrQualityDate && formatDate(ncr.ncrQualityDate));

        document.title = fileName;
        preview.dataset.reportFilename = fileName;
        document.querySelector("[data-report-back]").href = `/pages/ncr-details.html?id=${encodeURIComponent(ncr.Id ?? id)}`;
        loading.hidden = true;
        content.hidden = false;
        initReportPreviews();
    } catch {
        showError("An unexpected error occurred while loading the NCR report.");
    }
}

loadReport();
