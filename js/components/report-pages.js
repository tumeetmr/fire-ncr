/* The NCR report: two Letter pages in the paper form's order, then its attachments (if any): pictures as
   themselves, other files and videos as QR codes. The details page's Report tab,
   pages/ncr-report.html and ui-kit.html (C-048) all build it here, so they always match each other
   and the saved PDF. Styles: css/organisms/report-page.css (css/print.css only hides the app around it).

   <div class="report-preview__pages" data-report-content></div>
   renderReport(container, ncr, attachments); */
import { fillReport } from "./report-fields.js";
import { qrCode } from "./qr-code.js";
import { el } from "../utils/dom.js";
import { attachmentName, formatDate } from "../utils/formatters.js";
import { isWip } from "../utils/workflow.js";

// Five rows of codes fill one sheet; a row of pictures takes the space of two
const ROWS_PER_PAGE = 5;

const footer = (part) => `
    <footer class="report-page__footer">
        <span>NCR <span data-report-field="ncrNumber"></span> · Part ${part} of <span data-report-parts></span></span>
        <span>Printed <time data-report-printed-date></time></span>
    </footer>`;

const attachmentsPage = (part) => `
    <article class="report-preview__page">
        <div class="report-page">
            <header class="report-page__header">
                <h2 class="report-page__title">Non-Conformance Report</h2>
                <p class="report-page__number mono">NCR <span data-report-field="ncrNumber"></span></p>
            </header>

            <section class="report-page__section">
                <h3 class="report-page__section-title">Attachments</h3>
                <p class="report-page__hint" hidden>Scan a code with a phone camera to open the file or video.</p>
                <ul class="report-page__attachments" data-report-attachments></ul>
            </section>
            ${footer(part)}
        </div>
    </article>`;

// Fixed markup only: every value goes in through textContent (report-fields.js)
const REPORT_HTML = `
    <article class="report-preview__page">
        <div class="report-page">
            <header class="report-page__header">
                <div>
                    <img class="report-page__logo" src="/assets/images/crossfire-wordmark.png" alt="Crossfire">
                    <h2 class="report-page__title">Non-Conformance Report</h2>
                </div>
                <dl class="report-page__identifiers">
                    <dt>Document No.</dt><dd class="mono" data-report-field="isoDocumentNo"></dd>
                    <dt>Title</dt><dd data-report-field="isoTitle"></dd>
                    <dt>Revision</dt><dd data-report-field="isoRevisionNo"></dd>
                    <dt>Document date</dt><dd data-report-field="isoDocumentDate"></dd>
                    <dt>Revision date</dt><dd data-report-field="isoRevisionDate"></dd>
                    <dt>Approved by</dt><dd data-report-field="isoApprovedBy"></dd>
                </dl>
            </header>

            <section class="report-page__section">
                <h3 class="report-page__section-title">1 / Quality Representative</h3>
                <dl class="report-page__facts report-page__facts--form">
                    <div><dt>Identify Process Applicable</dt><dd data-report-choice="ncrProcessType"></dd></div>
                    <div><dt>Supplier Name</dt><dd data-report-field="supplier"></dd></div>
                    <div><dt>NCR No.</dt><dd class="mono" data-report-field="ncrNumber"></dd></div>
                    <div><dt>Description of Item (including SAP No.)</dt><dd data-report-field="item"></dd></div>
                    <div><dt>PO or Prod. No.</dt><dd class="mono" data-report-field="ncrPOProductionNo"></dd></div>
                    <div><dt>Sales Order No.</dt><dd class="mono" data-report-field="ncrSalesOrderNo"></dd></div>
                    <div><dt>Quantity Received</dt><dd data-report-field="ncrQuantityReceived"></dd></div>
                    <div><dt>Quantity Defective</dt><dd data-report-field="ncrQuantityDefective"></dd></div>
                    <div class="report-page__fact--full"><dt>Description of Defect</dt><dd class="report-page__long-text" data-report-field="ncrDefectDescription"></dd></div>
                    <div><dt>Item marked Nonconforming</dt><dd data-report-choice="ncrItemMarked"></dd></div>
                    <div><dt>Engineering required</dt><dd data-report-choice="ncrEngineeringRequired"></dd></div>
                    <div><dt>Quality Representative's Name</dt><dd data-report-field="qualityUser"></dd></div>
                    <div><dt>Date</dt><dd data-report-field="ncrQualityDate"></dd></div>
                </dl>
            </section>

            <section class="report-page__section">
                <h3 class="report-page__section-title">2 / Engineering</h3>
                <p class="report-page__not-required" data-engineering-note></p>
                <div class="report-page__boxes">
                    <section data-engineering-box data-report-group="engineer"></section>
                    <section data-engineering-box data-report-group="disposition"></section>
                </div>
            </section>
            ${footer(1)}
        </div>
    </article>

    <article class="report-preview__page">
        <div class="report-page">
            <header class="report-page__header">
                <h2 class="report-page__title">Non-Conformance Report</h2>
                <p class="report-page__number mono">NCR <span data-report-field="ncrNumber"></span></p>
            </header>

            <section class="report-page__section">
                <h3 class="report-page__section-title">3 / Purchasing</h3>
                <p class="report-page__not-required" data-purchasing-note></p>
                <div class="report-page__boxes">
                    <section data-purchasing-box data-report-group="decision"></section>
                    <section data-purchasing-box data-report-group="return"></section>
                    <section data-purchasing-box data-report-group="signoff"></section>
                </div>
            </section>

            <section class="report-page__section">
                <h3 class="report-page__section-title">4 / Quality close-out</h3>
                <p class="report-page__not-required" data-closeout-note></p>
                <div class="report-page__boxes">
                    <section data-closeout-box data-report-group="reinspection"></section>
                </div>
                <p class="report-page__replaced-by" data-report-replaced-by hidden></p>
            </section>
            ${footer(2)}
        </div>
    </article>`;

// The line shown in place of a section with nothing to print; no text hides it
function setNote(root, section, text) {
    const note = root.querySelector(`[data-${section}-note]`);
    note.textContent = text;
    note.hidden = !text;
}

// "2026-012 Acme Steel": the name the browser suggests for Save as PDF
export function reportFileName(ncr) {
    const supplier = (ncr.supplier?.supName ?? "").replace(/[\\/:*?"<>|]/g, "").trim();
    return supplier ? `${ncr.ncrNumber} ${supplier}` : ncr.ncrNumber;
}

// The web address of an attachment, or null when it is not one (it then has no code to scan).
// This is where the file itself is stored, so a supplier can open it without signing in.
function attachmentUrl(attachment) {
    try {
        const url = new URL(attachment.attLocation);
        return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch {
        return null;
    }
}

// A picture is shown as itself; anything else (or a picture that will not load) is a code to scan
function renderAttachment({ attachment, url, isPicture }) {
    const name = attachmentName(attachment);
    const row = el("li", `report-page__attachment${isPicture ? " report-page__attachment--picture" : ""}`);
    const link = el("a", "report-page__attachment-name", name);
    link.href = url;
    link.target = "_blank";
    link.rel = "noreferrer noopener";

    const text = el("div", "report-page__attachment-text");
    text.append(link, el("span", "", [attachment.attType, attachment.attUploadedDate && formatDate(attachment.attUploadedDate)].filter(Boolean).join(" · ")));
    if (attachment.attDescription) text.append(el("span", "report-page__attachment-description", attachment.attDescription));

    const code = () => qrCode(url, `QR code for ${name}`);
    if (isPicture) {
        const image = el("img", "report-page__attachment-image");
        image.alt = attachment.attDescription || name;
        image.addEventListener("error", () => image.replaceWith(code()), { once: true });
        image.src = url;
        row.append(image, text);
    } else {
        row.append(code(), text);
    }
    return row;
}

// Pairs side by side, pictures first. A pair of pictures is as tall as two pairs of codes.
function attachmentRows(attachments) {
    const files = attachments
        .map((attachment) => ({ attachment, url: attachmentUrl(attachment), isPicture: attachment.attType === "Picture" }))
        .filter((file) => file.url);
    const rows = [];
    for (const isPicture of [true, false]) {
        const group = files.filter((file) => file.isPicture === isPicture);
        for (let start = 0; start < group.length; start += 2) {
            rows.push({ height: isPicture ? 2 : 1, files: group.slice(start, start + 2) });
        }
    }
    return rows;
}

// As many extra sheets as the attachments need; none without attachments
function addAttachmentPages(container, attachments) {
    let list = null;
    let space = 0;
    for (const { height, files } of attachmentRows(attachments)) {
        if (height > space) {
            container.insertAdjacentHTML("beforeend", attachmentsPage(container.children.length + 1));
            list = container.lastElementChild.querySelector("[data-report-attachments]");
            space = ROWS_PER_PAGE;
        }
        list.append(...files.map(renderAttachment));
        space -= height;
        // The hint is only for sheets that have a code on them
        if (!files[0].isPicture) list.previousElementSibling.hidden = false;
    }
}

// attachments: what GET /api/ncrs/:id/attachments returns
export function renderReport(container, ncr, attachments = []) {
    container.innerHTML = REPORT_HTML;
    addAttachmentPages(container, attachments);
    container.querySelectorAll("[data-report-parts]").forEach((parts) => { parts.textContent = container.children.length; });
    fillReport(container, ncr);

    const engineeringRequired = ncr.ncrEngineeringRequired == null || Number(ncr.ncrEngineeringRequired) === 1;
    const engineeringNote = engineeringRequired ? "Engineering section not completed" : "Engineering not required";
    setNote(container, "engineering", ncr.engineering ? "" : engineeringNote);
    setNote(container, "purchasing", ncr.purchasing ? "" : "Purchasing section not completed");
    setNote(container, "closeout", ncr.closeout ? "" : "Close-out section not completed");
    // Until Purchasing is filled in, a WIP NCR has no "Supplier return: not applicable" to explain
    if (!ncr.purchasing && isWip(ncr)) container.querySelectorAll("[data-purchasing-box]").forEach((box) => { box.hidden = true; });

    const preview = container.closest("[data-report-preview]");
    if (preview) preview.dataset.reportFilename = reportFileName(ncr);
}
