export function initReportPreviews(root = document) {
    root.querySelectorAll("[data-report-preview]").forEach(preview => {
        if (preview.dataset.reportReady) return;
        preview.dataset.reportReady = "true";
        preview.querySelector("[data-report-print]")?.addEventListener("click", () => {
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
