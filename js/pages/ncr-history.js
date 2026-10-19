import { listNcrs, getLookups } from "../services/ncr-service.js";
import {
    formatDate, formatUserName, stageLabel, processTypeLabel, daysBetween, formatDuration
} from "../utils/formatters.js";

const tableBody = document.querySelector(".ncr-table tbody");
const COLUMNS = 11;

// --- Persistent Sorting State Variables ---
let currentNcrData = [];
let currentSortKey = null;
let isAscending = true;

function messageButton(text, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn--secondary";
    button.textContent = text;
    button.addEventListener("click", onClick);
    return button;
}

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
    link.className = "link-id";
    link.href = `/pages/ncr-details.html?id=${id}`;
    link.textContent = text;
    return link;
}

function buildRow(ncr) {
    const row = document.createElement("tr");

    const numberContent = [detailsLink(ncr.Id, ncr.ncrNumber)];
    if (ncr.replacement) {
        const note = document.createElement("small");
        note.className = "replaced-by";
        note.append("Replaced by ", detailsLink(ncr.replacement.Id, ncr.replacement.ncrNumber));
        numberContent.push(note);
    }
    addCell(row, ...numberContent);

    const badge = document.createElement("span");
    badge.className = "chip " + (ncr.ncrStatus === "Closed" ? "chip--green" : "chip--blue");
    badge.textContent = ncr.ncrStatus;
    addCell(row, badge);

    addCell(row, stageLabel(ncr.ncrStage) ?? "—");
    addCell(row, processTypeLabel(ncr.ncrProcessType));
    addCell(row, ncr.supplier?.supName ?? "—");
    addCell(row, ncr.ncrPOProductionNo);
    addCell(row, ncr.product.prodDescription);
    addCell(row, String(ncr.ncrQuantityDefective));
    addCell(row, formatUserName(ncr.qualityUser));
    addCell(row, formatDate(ncr.ncrQualityDate));
    addCell(row, formatDuration(daysBetween(ncr.ncrQualityDate, ncr.ncrClosedAt)));

    return row;
}

// --- Sorting Valuation & UI Rendering Pipelines ---

function getFieldValue(item, key) {
    switch (key) {
        case 'ncrNo': return item.ncrNumber;
        case 'status': return item.ncrStatus;
        case 'stage': return item.ncrStage;
        case 'process': return item.ncrProcessType;
        case 'supplier': return item.supplier?.supName || '';
        case 'poNo': return item.ncrPOProductionNo;
        case 'item': return item.product?.prodDescription || '';
        case 'qtyDefective': return Number(item.ncrQuantityDefective) || 0;
        case 'raisedBy': return formatUserName(item.qualityUser) || ''; 
        case 'dateRaised': return item.ncrQualityDate ? new Date(item.ncrQualityDate).toISOString() : '';
        case 'daysOpen': return daysBetween(item.ncrQualityDate, item.ncrClosedAt) || 0;
        default: return '';
    }
}

function processSortAndRender() {
    if (currentSortKey) {
        currentNcrData.sort((a, b) => {
            const valA = getFieldValue(a, currentSortKey);
            const valB = getFieldValue(b, currentSortKey);

            if (typeof valA === 'number' && typeof valB === 'number') {
                return isAscending ? valA - valB : valB - valA;
            }

            const strA = String(valA).toLowerCase();
            const strB = String(valB).toLowerCase();

            if (strA < strB) return isAscending ? -1 : 1;
            if (strA > strB) return isAscending ? 1 : -1;
            return 0;
        });
    }

    tableBody.replaceChildren(...currentNcrData.map(buildRow));
    updateHeaderUI();
}

function updateHeaderUI() {
    document.querySelectorAll('.sort-btn').forEach(button => {
        const th = button.closest('th');
        if (!th) return;

        const sortKey = button.getAttribute('data-sort');
        const existingArrow = button.querySelector('.sort-arrow');
        if (existingArrow) existingArrow.remove();

        if (sortKey === currentSortKey) {
            th.setAttribute('aria-sort', isAscending ? 'ascending' : 'descending');
            const arrow = document.createElement('span');
            arrow.className = 'sort-arrow';
            arrow.style.marginLeft = '5px';
            arrow.innerHTML = isAscending ? ' ▲' : ' ▼';
            button.appendChild(arrow);
        } else {
            th.removeAttribute('aria-sort');
        }
    });
}

// Global delegated interaction for table headers
const tableHeader = document.querySelector(".ncr-table thead");
if (tableHeader) {
    tableHeader.addEventListener('click', (e) => {
        const button = e.target.closest('.sort-btn');
        if (!button) return;

        const sortKey = button.getAttribute('data-sort');
        if (currentSortKey === sortKey) {
            isAscending = !isAscending;
        } else {
            currentSortKey = sortKey;
            isAscending = true;
        }

        processSortAndRender();
    });
}

const searchInput = document.querySelector("#search-input");
const statusSelect = document.querySelector("#status-select");
const stageSelect = document.querySelector("#stage-select");
const processSelect = document.querySelector("#process-select");
const supplierSelect = document.querySelector("#supplier-select");
const selects = [statusSelect, stageSelect, processSelect, supplierSelect];
const resultCount = document.querySelector("#result-count");

function fillSelect(select, items, getValue, getText) {
    select.append(...items.map((item) => new Option(getText(item), getValue(item))));
}

async function loadLookups() {
    const res = await getLookups();
    if (!res.ok) return;

    const same = (value) => value;
    fillSelect(statusSelect, res.data.statuses, same, same);
    fillSelect(stageSelect, res.data.stages, same, same);
    fillSelect(processSelect, res.data.processTypes, same, same);
    fillSelect(supplierSelect, res.data.suppliers, (s) => s.Id, (s) => s.supName);
}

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

function clearFilters() {
    clearTimeout(timer);
    searchInput.value = "";
    for (const select of selects) select.value = "";
    loadList();
}

document.querySelector("#clear-filters-btn").addEventListener("click", clearFilters);

let latestLoad = 0;

async function loadList() {
    const loadId = ++latestLoad;
    const filters = currentFilters();
    const filtersOn = Object.keys(filters).length > 0;

    showState("loading");
    resultCount.textContent = "";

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
        // Cache data array and execute sort and render pipeline cleanly
        currentNcrData = res.data;
        processSortAndRender();
    }
}

let timer;
searchInput.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(loadList, 250);
});

for (const select of selects) select.addEventListener("change", loadList);

// The header search sends people here with ?search=
searchInput.value = new URLSearchParams(window.location.search).get("search") ?? "";

loadLookups();
loadList();
