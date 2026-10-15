import { listNcrs } from "../services/ncr-service.js";
import {
    formatDate, formatUserName, stageLabel, processTypeLabel, daysBetween, formatDuration
} from "../utils/formatters.js";

const tableBody = document.querySelector(".ncr-table tbody");
const COLUMNS = 11;

function messageButton(text, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button-secondary";
    button.textContent = text;
    button.addEventListener("click", onClick);
    return button;
}

// What each table state says, buttons and links are made fresh each time
const STATES = {
    loading: () => ["Loading NCRs…"],
    empty: () => {
        const createLink = document.createElement("a");
        createLink.href = "/pages/ncr-create.html";
        createLink.textContent = "Create one";
        return ["No NCRs yet. ", createLink];
    },
    noMatches: () => ["No NCRs match your filters. ", messageButton("Clear filters", clearFilters)],
    error: () => ["Could not load NCRs. ", messageButton("Retry", loadList)]
};

// One cell that spans the whole table, for the loading, empty, no matches and error messages.
// role="status" so screen readers announce the change.
function showState(state) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = COLUMNS;
    cell.className = "empty-state";

    const status = document.createElement("div");
    status.setAttribute("role", "status");
    status.append(...STATES[state]());

    cell.append(status);
    row.append(cell);
    tableBody.replaceChildren(row);
}

function addCell(row, ...content) {
    const cell = document.createElement("td");
    cell.append(...content);
    row.append(cell);
}

function detailsLink(id, text) {
    const link = document.createElement("a");
    link.href = `/pages/ncr-details.html?id=${id}`;
    link.textContent = text;
    return link;
}

// textContent only, supplier and product names come from users
function buildRow(ncr) {
    const row = document.createElement("tr");

    // Replaced NCRs get a small line under the number pointing to the new one
    const numberContent = [detailsLink(ncr.Id, ncr.ncrNumber)];
    if (ncr.replacement) {
        const note = document.createElement("small");
        note.className = "replaced-by";
        note.append("Replaced by ", detailsLink(ncr.replacement.Id, ncr.replacement.ncrNumber));
        numberContent.push(note);
    }
    addCell(row, ...numberContent);

    const badge = document.createElement("span");
    badge.className = "badge " + (ncr.ncrStatus === "Closed" ? "badge-closed" : "badge-active");
    badge.textContent = ncr.ncrStatus;
    addCell(row, badge);

    addCell(row, stageLabel(ncr.ncrStage) ?? "—");
    addCell(row, processTypeLabel(ncr.ncrProcessType));
    // supplier is null for a WIP NCR
    addCell(row, ncr.supplier?.supName ?? "—");
    addCell(row, ncr.ncrPOProductionNo);
    addCell(row, ncr.product.prodDescription);
    addCell(row, String(ncr.ncrQuantityDefective));
    addCell(row, formatUserName(ncr.qualityUser));
    addCell(row, formatDate(ncr.ncrQualityDate));
    // Closed NCRs stop counting on the day they closed
    addCell(row, formatDuration(daysBetween(ncr.ncrQualityDate, ncr.ncrClosedAt)));

    return row;
}

const searchInput = document.querySelector("#search-input");
const filterControls = document.querySelectorAll(".filter-bar input, .filter-bar select");

// True when the search box or any dropdown has something in it
function filtersOn() {
    return [...filterControls].some((control) => control.value.trim() !== "");
}

// Empties the search box and puts every dropdown back on "All", then reloads
function clearFilters() {
    clearTimeout(timer);
    for (const control of filterControls) control.value = "";
    loadList();
}

document.querySelector("#clear-filters-btn").addEventListener("click", clearFilters);

// Bumped on every load so a slow older response can't overwrite a newer one
let latestLoad = 0;

// Reloads the table from the server using whatever is in the filter bar
async function loadList() {
    const loadId = ++latestLoad;
    const term = searchInput.value.trim();

    // An empty box sends no search at all, so the full list comes back
    const filters = {};
    if (term) filters.search = term;

    showState("loading");
    const res = await listNcrs(filters);
    if (loadId !== latestLoad) return;

    if (!res.ok) {
        showState("error");
    } else if (res.data.length === 0 && filtersOn()) {
        showState("noMatches");
    } else if (res.data.length === 0) {
        showState("empty");
    } else {
        tableBody.replaceChildren(...res.data.map(buildRow));
    }
}

// Wait until the user stops typing so we send one request, not one per keystroke
let timer;
searchInput.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(loadList, 250);
});

loadList();
