import { getStats, listNcrs } from "../services/ncr-service.js";
import { formatDuration, formatDate } from "../utils/formatters.js";

// Get the summary card elements that we need to update
const activeElement = document.querySelector("#card-active-ncrs");
const stageElements = {
    Quality: document.querySelector("#card-with-quality"),
    Engineering: document.querySelector("#card-with-engineering"),
    Operations: document.querySelector("#card-with-operations"),
    Procurement: document.querySelector("#card-with-procurement")
};
const turnaroundElement = document.querySelector("#card-avg-turnaround");
const errorElement = document.querySelector("#stats-error");

// Show a message and leave the cards on their dash
function showError(message) {
    errorElement.textContent = message;
    errorElement.hidden = false;
}

// Put the numbers from the server into the cards
function fillCards(stats) {
    activeElement.textContent = stats.activeCount;

    for (const [stage, element] of Object.entries(stageElements)) {
        element.textContent = stats.byStage[stage] ?? 0;
    }

    // null when nothing is closed yet, formatDuration turns that into a dash
    turnaroundElement.textContent = formatDuration(stats.averageTurnaroundDays);
}

// Wait for the server, getStats() gives back a promise and not the numbers
async function loadStats() {
    const res = await getStats();
    if (!res.ok) {
        const message = Object.values(res.errors || {}).join(" ");
        showError(message || "The dashboard numbers could not be loaded.");
    } else {
        fillCards(res.data);
    }
}

// Not awaited, so the recent NCRs table can show Loading… at the same time
loadStats();

// == Recent NCRs table

const recentBody = document.querySelector("#recent-ncrs-tbody");
const RECENT_COLUMNS = 4;

// One cell that spans the whole table, for the loading, empty and error messages.
// role="status" so screen readers announce the change.
function showMessageRow(...content) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = RECENT_COLUMNS;
    cell.className = "empty-state";

    const status = document.createElement("div");
    status.setAttribute("role", "status");
    status.append(...content);

    cell.append(status);
    row.append(cell);
    recentBody.replaceChildren(row);
}

function addCell(row, content) {
    const cell = document.createElement("td");
    cell.append(content);
    row.append(cell);
}

// textContent only, supplier names come from users
function buildRecentRow(ncr) {
    const row = document.createElement("tr");

    const link = document.createElement("a");
    link.className = "link-id";
    link.href = `/pages/ncr-details.html?id=${ncr.Id}`;
    link.textContent = ncr.ncrNumber;
    addCell(row, link);

    const badge = document.createElement("span");
    badge.className = "badge " + (ncr.ncrStatus === "Closed" ? "badge-closed" : "badge-active");
    badge.textContent = ncr.ncrStatus;
    addCell(row, badge);

    // supplier is null for a WIP NCR
    addCell(row, ncr.supplier?.supName ?? "—");
    addCell(row, formatDate(ncr.ncrQualityDate));

    return row;
}

async function loadRecent() {
    showMessageRow("Loading…");
    const recentRes = await listNcrs();

    if (!recentRes.ok) {
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "btn btn--secondary";
        retry.textContent = "Retry";
        retry.addEventListener("click", loadRecent);
        showMessageRow("The recent NCRs could not be loaded. ", retry);
        return;
    }

    const recent = recentRes.data.slice(0, 8);
    if (recent.length === 0) {
        const createLink = document.createElement("a");
        createLink.href = "/pages/ncr-create.html";
        createLink.textContent = "Create one";
        showMessageRow("No NCRs yet. ", createLink);
    } else {
        recentBody.replaceChildren(...recent.map(buildRecentRow));
    }
}

loadRecent();
