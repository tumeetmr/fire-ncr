export function initReportPreviews(root = document) {
    root.querySelectorAll("[data-report-preview]").forEach(preview => {
        if (preview.dataset.reportReady) return;
        preview.dataset.reportReady = "true";
        preview.querySelector("[data-report-print]")?.addEventListener("click", () => window.print());
        preview.querySelector("[data-report-download]")?.addEventListener("click", () => {
            const hook = preview.querySelector("[data-report-download-hook]");
            if (hook) hook.hidden = false;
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
