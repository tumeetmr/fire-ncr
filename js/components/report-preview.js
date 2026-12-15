/* Report preview (template, css/templates/report-preview.css): the Save as PDF button, the
   Full / Supplier switch, and the sheet's size on screen. */
import { fillPrintedDate } from "./report-fields.js";

// The sheet's width in px (8.5in, --report-page-width)
const SHEET_WIDTH = 816;
// Phones read the report in one column instead (css/organisms/report-page.css)
const phone = window.matchMedia("(max-width: 800px)");

// In a column narrower than the paper, the whole sheet is scaled down, so its lines break
// exactly where they do in the PDF. css/print.css sets it back to full size.
function fitSheets(pages) {
    const width = pages.clientWidth;
    if (!width) return; // the tab is closed
    pages.style.setProperty("--report-zoom", phone.matches ? 1 : Math.min(1, width / SHEET_WIDTH));
}

export function initReportPreviews(root = document) {
    root.querySelectorAll("[data-report-preview]").forEach(preview => {
        if (preview.dataset.reportReady) return;
        preview.dataset.reportReady = "true";
        const pages = preview.querySelector(".report-preview__pages");
        if (pages) new ResizeObserver(() => fitSheets(pages)).observe(pages);
        // Printing the next day still shows the day it was printed
        window.addEventListener("beforeprint", () => fillPrintedDate(preview));
        preview.querySelector("[data-report-print]")?.addEventListener("click", async () => {
            // A picture still loading would print as an empty box; one that fails becomes a QR code
            await Promise.allSettled([...preview.querySelectorAll("img")].map(image => image.decode()));
            const originalTitle = document.title;
            const fileName = preview.dataset.reportFilename;
            if (fileName) document.title = fileName;
            const restoreTitle = () => {
                document.title = originalTitle;
                window.removeEventListener("afterprint", restoreTitle);
            };
            window.addEventListener("afterprint", restoreTitle);
            window.print();
            // Some browsers skip afterprint when the dialog is cancelled; print() blocks, so restore here too
            restoreTitle();
        });
        preview.querySelectorAll("[data-report-type]").forEach(button => {
            button.addEventListener("click", () => {
                preview.querySelectorAll("[data-report-type]").forEach(option => {
                    option.setAttribute("aria-pressed", String(option === button));
                });
                preview.classList.toggle("report-preview--supplier", button.dataset.reportType === "supplier");
            });
        });
    });
}
