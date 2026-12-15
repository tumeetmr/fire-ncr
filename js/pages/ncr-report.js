// The printable NCR report (?id=), laid out like the paper form.
import { getNcrById } from "../services/ncr-service.js";
import { listAttachments } from "../services/attachment-service.js";
import { renderReport, reportFileName } from "../components/report-pages.js";
import { initReportPreviews } from "../components/report-preview.js";
import { errorText } from "../utils/dom.js";
import { idFromUrl, ncrDetailsUrl } from "../utils/paths.js";

const id = idFromUrl();
const loading = document.querySelector("#report-loading");
const error = document.querySelector("#report-error");
const content = document.querySelector("[data-report-content]");

function showError(message) {
    loading.hidden = true;
    error.textContent = message;
    error.hidden = false;
}

async function loadReport() {
    if (!id) {
        showError("A valid NCR ID was not provided in the URL.");
        return;
    }

    const [result, files] = await Promise.all([getNcrById(id), listAttachments(id)]);
    if (!result.ok || !result.data) {
        showError(errorText(result, "The NCR report could not be loaded."));
        return;
    }

    // A report that silently left its attachments out would look complete
    if (!files.ok) {
        showError(errorText(files, "The NCR's attachments could not be loaded."));
        return;
    }

    const ncr = result.data;
    renderReport(content, ncr, files.data);

    document.title = reportFileName(ncr);
    document.querySelector("[data-report-back]").href = ncrDetailsUrl(ncr.Id);

    loading.hidden = true;
    content.hidden = false;
    initReportPreviews();
}

loadReport();
