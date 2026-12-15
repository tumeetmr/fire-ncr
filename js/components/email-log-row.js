/* One row of the Users page Email log table, built from a row of GET /api/email-log.
   Same cell types as the NCR log (css/molecules/table-cells.css). textContent only.

   buildEmailLogRow(email)
   matchesEmail(email, { status })   status: "", "sent" or "failed" */
import { el } from "../utils/dom.js";
import { formatDateTime } from "../utils/formatters.js";

export const EMAIL_STATUS_LABEL = { sent: "Sent", failed: "Failed" };
const STATUS_CHIPS = { sent: "chip--green", failed: "chip--red" };

function cell(label, content) {
    const td = document.createElement("td");
    td.dataset.label = label;
    td.append(content);
    return td;
}

function statusCell(email) {
    const box = el("div", "cell-chips");
    box.append(el("span", `chip ${STATUS_CHIPS[email.emlStatus] ?? "chip--grey"}`, EMAIL_STATUS_LABEL[email.emlStatus] ?? email.emlStatus));
    // Why it failed, under the chip (the full error is in the server log)
    if (email.emlStatus === "failed" && email.emlError) box.append(el("span", "hint", email.emlError));
    return box;
}

function previewCell(email) {
    if (!email.emlPreviewUrl) return el("span", "cell-text", "—");
    const link = el("a", null, "Open preview");
    link.href = email.emlPreviewUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.append(el("span", "sr-only", ` of "${email.emlSubject}" (opens in a new tab)`));
    return link;
}

export function buildEmailLogRow(email) {
    const row = document.createElement("tr");
    const subject = el("div", "cell-main");
    subject.append(el("strong", "cell-main__title", email.emlSubject));

    row.append(
        cell("Time", el("div", "cell-date", formatDateTime(email.emlCreatedAt))),
        cell("To", el("div", "cell-text", email.emlTo)),
        cell("Subject", subject),
        cell("Status", statusCell(email)),
        cell("Preview", previewCell(email))
    );
    return row;
}

export const matchesEmail = (email, { status }) => !status || email.emlStatus === status;
