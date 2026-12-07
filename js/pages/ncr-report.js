// The printable NCR report (?id=), laid out like the paper form.
import { getNcrById } from "../services/ncr-service.js";
import { fillReport, fillPrintedDate } from "../components/report-fields.js";
import { initReportPreviews } from "../components/report-preview.js";
import { errorText } from "../utils/dom.js";
import { idFromUrl, ncrDetailsUrl } from "../utils/paths.js";
import { isWip } from "../utils/workflow.js";

const id = idFromUrl();
const loading = document.querySelector("#report-loading");
const error = document.querySelector("#report-error");
const content = document.querySelector("[data-report-content]");
const preview = document.querySelector("[data-report-preview]");

function showError(message) {
    loading.hidden = true;
    error.textContent = message;
    error.hidden = false;
}

// "2026-012 Acme Steel": the name the browser suggests for Save as PDF
function reportFileName(ncr) {
    const supplier = (ncr.supplier?.supName ?? "").replace(/[\\/:*?"<>|]/g, "").trim();
    return supplier ? `${ncr.ncrNumber} ${supplier}` : ncr.ncrNumber;
}

// Engineering: its fields, "not required", or "not completed yet"
function showEngineering(ncr) {
    const required = Number(ncr.ncrEngineeringRequired) === 1;
    const done = required && Boolean(ncr.engineering);
    document.querySelector("[data-engineering-not-required]").hidden = required;
    document.querySelector("[data-engineering-pending]").hidden = !required || done;
    document.querySelector("[data-engineering-content]").hidden = !done;
}

// Purchasing: its boxes, or "not completed yet". A WIP NCR still shows that Supplier return does not apply.
function showPurchasing(ncr) {
    const done = Boolean(ncr.purchasing);
    document.querySelector("[data-purchasing-pending]").hidden = done;
    document.querySelector("[data-purchasing-content]").hidden = !done && !isWip(ncr);
}

// Close-out: its box, or "not completed yet"
function showCloseout(ncr) {
    const done = Boolean(ncr.closeout);
    document.querySelector("[data-closeout-pending]").hidden = done;
    document.querySelector("[data-closeout-content]").hidden = !done;
}

// Printing the next day still shows the day it was printed
window.addEventListener("beforeprint", () => fillPrintedDate(content));

async function loadReport() {
    if (!id) {
        showError("A valid NCR ID was not provided in the URL.");
        return;
    }

    const result = await getNcrById(id);
    if (!result.ok || !result.data) {
        showError(errorText(result, "The NCR report could not be loaded."));
        return;
    }

    const ncr = result.data;
    fillReport(content, ncr);
    showEngineering(ncr);
    showPurchasing(ncr);
    showCloseout(ncr);

    document.title = reportFileName(ncr);
    preview.dataset.reportFilename = reportFileName(ncr);
    document.querySelector("[data-report-back]").href = ncrDetailsUrl(ncr.Id);

    loading.hidden = true;
    content.hidden = false;
    initReportPreviews();
}

loadReport();
