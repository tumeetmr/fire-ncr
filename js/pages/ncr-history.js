import { listNcrs, getLookups } from "../services/ncr-service.js";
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
const statusSelect = document.querySelector("#status-select");
const stageSelect = document.querySelector("#stage-select");
const processSelect = document.querySelector("#process-select");
const supplierSelect = document.querySelector("#supplier-select");
const selects = [statusSelect, stageSelect, processSelect, supplierSelect];
const resultCount = document.querySelector("#result-count");

// Adds one <option> per item after the "All ..." option that's already there
function fillSelect(select, items, getValue, getText) {
    select.append(...items.map((item) => new Option(getText(item), getValue(item))));
}

// Fills the dropdowns, if this fails they just keep their "All ..." option
async function loadLookups() {
    const res = await getLookups();
    if (!res.ok) return;

    const same = (value) => value;
    fillSelect(statusSelect, res.data.statuses, same, same);
    fillSelect(stageSelect, res.data.stages, same, same);
    fillSelect(processSelect, res.data.processTypes, same, same);
    fillSelect(supplierSelect, res.data.suppliers, (s) => s.Id, (s) => s.supName);
}

// Every control in the filter bar, empty ones left out so they're not sent as "undefined".
// The supplier <select> is named "supplier" but the API wants supplierId.
function currentFilters() {
    const filters = {
        status: statusSelect.value || undefined,
        stage: stageSelect.value || undefined,
        processType: processSelect.value || undefined,
        supplierId: supplierSelect.value || undefined,
        search: searchInput.value.trim() || undefined,
    };
    return Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
}

// Resets every control including the search box, then reloads
function clearFilters() {
    clearTimeout(timer);
    searchInput.value = "";
    for (const select of selects) select.value = "";
    loadList();
}

document.querySelector("#clear-filters-btn").addEventListener("click", clearFilters);

// Bumped on every load so a slow older response can't overwrite a newer one
let latestLoad = 0;

// Reloads the table from the server using whatever is in the filter bar
async function loadList() {
    const loadId = ++latestLoad;
    const filters = currentFilters();
    const filtersOn = Object.keys(filters).length > 0;

    showState("loading");
    resultCount.textContent = "";

    // With filters on, also fetch the full list so we know the "of 12" total
    const [res, allRes] = await Promise.all([
        listNcrs(filters),
        filtersOn ? listNcrs() : null
    ]);
    if (loadId !== latestLoad) return;

    if (!res.ok) {
        showState("error");
        return;
    }

    const total = allRes?.ok ? allRes.data.length : res.data.length;
    if (!filtersOn || allRes.ok) {
        resultCount.textContent = `Showing ${res.data.length} of ${total}`;
    }

    if (res.data.length === 0 && filtersOn) {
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

// Dropdowns only change once per pick, so reload straight away
for (const select of selects) select.addEventListener("change", loadList);

loadLookups();
loadList();
