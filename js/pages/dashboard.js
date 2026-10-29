import { listNcrs, getLookups } from "../services/ncr-service.js";
import { formatDate } from "../utils/formatters.js";
import { initSegmented, setFilterCount } from "../components/segmented.js";
import { initSearch } from "../components/search.js";
import { createTableControls } from "../components/table-controls.js";
import { buildNcrRow, stageInfo, STAGE_ORDER } from "../components/ncr-log-row.js";

// No sign-in yet (Prototype 1 is the Quality Rep only), the same placeholder
// person as the app header. "My queue" is the active NCRs waiting on their stage.
const MY_STAGE = "Quality";

const queueFilter = document.querySelector("#queue-filter");
const searchForm = document.querySelector("#log-search");
const searchInput = document.querySelector("#log-search-input");
const supplierSelect = document.querySelector("#supplier-select");
const stageSelect = document.querySelector("#stage-select");
const sortSelect = document.querySelector("#sort-select");
const exportButton = document.querySelector("#export-csv");

initSegmented();
initSearch();

const QUEUES = {
    mine: ncr => ncr.ncrStatus === "Active" && ncr.ncrStage === MY_STAGE,
    active: ncr => ncr.ncrStatus === "Active",
    closed: ncr => ncr.ncrStatus === "Closed"
};

function messageButton(text, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn--secondary";
    button.textContent = text;
    button.addEventListener("click", onClick);
    return button;
}

const table = createTableControls({
    table: document.querySelector("#log-table"),
    pager: document.querySelector("#pager"),
    pageSize: 10,
    columns: 7,
    sort: { key: "created", dir: "desc" },
    sorters: {
        number: ncr => ncr.ncrNumber,
        supplier: ncr => ncr.supplier?.supName ?? "",
        stage: ncr => STAGE_ORDER.indexOf(ncr.ncrStage) + (ncr.ncrStatus === "Closed" ? STAGE_ORDER.length : 0),
        // Same day: the one raised later comes first when newest is on top
        created: ncr => `${ncr.ncrQualityDate} ${ncr.ncrCreatedAt}`
    },
    matches(ncr, { queue, search, supplierId, stage }) {
        if (!QUEUES[queue](ncr)) return false;
        if (supplierId && String(ncr.supplier?.Id) !== supplierId) return false;
        if (stage && ncr.ncrStage !== stage) return false;
        if (search) {
            const haystack = [ncr.ncrNumber, ncr.supplier?.supName, ncr.product.prodSAPNumber, ncr.product.prodDescription,
                ncr.ncrPOProductionNo, ncr.ncrSalesOrderNo, ncr.ncrDefectDescription].join(" ").toLowerCase();
            if (!haystack.includes(search.toLowerCase())) return false;
        }
        return true;
    },
    renderRow: ncr => buildNcrRow(ncr, { myStage: MY_STAGE }),
    states: {
        loading: () => ["Loading NCRs…"],
        empty: () => {
            const createLink = document.createElement("a");
            createLink.href = "/pages/ncr-create.html";
            createLink.textContent = "Create one";
            return ["No NCRs yet. ", createLink];
        },
        noMatches: () => ["No NCRs match your filters. ", messageButton("Clear filters", clearFilters)],
        error: () => ["Could not load NCRs. ", messageButton("Retry", loadLog)]
    },
    onChange: syncControls
});

// Keep the phone's "Sort by" list in step with the table headers
function syncControls() {
    const { key, dir } = table.getSort();
    sortSelect.value = [...sortSelect.options].some(o => o.value === `${key}-${dir}`) ? `${key}-${dir}` : "";
    exportButton.disabled = table.getFiltered().length === 0;
}

// The numbers on the three buttons count every NCR, whatever else is filtered
function updateCounts(ncrs) {
    for (const button of queueFilter.querySelectorAll(".segmented__btn")) {
        setFilterCount(button, ncrs.filter(QUEUES[button.dataset.value]).length);
    }
}

function fillSelect(select, items, getValue, getText) {
    select.append(...items.map(item => new Option(getText(item), getValue(item))));
}

async function loadLookups() {
    const res = await getLookups();
    if (!res.ok) return;

    const same = value => value;
    fillSelect(supplierSelect, res.data.suppliers, s => s.Id, s => s.supName);
    fillSelect(stageSelect, res.data.stages, same, same);
}

// == Filters. The table redraws itself on each change and goes back to page 1.

queueFilter.addEventListener("filterchange", event => table.setFilters({ queue: event.detail.value }));
searchForm.addEventListener("search", event => table.setFilters({ search: event.detail.query }));

// Search as you type as well as on Enter, the list is already in the browser
searchInput.addEventListener("input", () => table.setFilters({ search: searchInput.value.trim() }));

supplierSelect.addEventListener("change", () => table.setFilters({ supplierId: supplierSelect.value }));
stageSelect.addEventListener("change", () => table.setFilters({ stage: stageSelect.value }));
sortSelect.addEventListener("change", () => {
    const [key, dir] = sortSelect.value.split("-");
    table.setSort(key, dir);
});

function clearFilters() {
    searchInput.value = "";
    searchInput.dispatchEvent(new Event("input")); // so the clear button hides
    supplierSelect.value = "";
    stageSelect.value = "";
    table.setFilters({ queue: "active", search: "", supplierId: "", stage: "" });

    // "No matches" can come from the queue too, so put the highlight back on All active
    for (const button of queueFilter.querySelectorAll(".segmented__btn")) {
        button.setAttribute("aria-pressed", String(button.dataset.value === "active"));
    }
}

// == Export CSV: every row that matches the filters, not only the page on screen

// A cell that starts with = + - or @ would run as a formula in Excel, so put a ' in front
function csvCell(value) {
    let text = String(value ?? "");
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
}

exportButton.addEventListener("click", () => {
    const header = ["NCR no.", "Supplier", "Item", "SAP number", "Defect", "Quantity defective", "Quantity received", "Stage", "Status", "Created"];
    const lines = table.getFiltered().map(ncr => [
        ncr.ncrNumber, ncr.supplier?.supName ?? "WIP (Production Order)", ncr.product.prodDescription, ncr.product.prodSAPNumber,
        ncr.ncrDefectDescription, ncr.ncrQuantityDefective, ncr.ncrQuantityReceived,
        stageInfo(ncr).label, ncr.ncrStatus, formatDate(ncr.ncrQualityDate)
    ]);

    const csv = [header, ...lines].map(line => line.map(csvCell).join(",")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    link.download = `ncr-log-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
});

// == Load

async function loadLog() {
    table.showState("loading");
    const res = await listNcrs();
    if (!res.ok) {
        table.showState("error");
        return;
    }
    updateCounts(res.data);

    // An empty queue is a dead end on first load, so show All active instead
    if (startQueue === "mine" && !res.data.some(QUEUES.mine)) {
        table.setFilters({ queue: "active" });
        for (const button of queueFilter.querySelectorAll(".segmented__btn")) {
            button.setAttribute("aria-pressed", String(button.dataset.value === "active"));
        }
    }
    table.setRows(res.data);
}

// The header search sends people here with ?search=. They want everything that
// matches, not only their queue, so start on All active.
const incomingSearch = new URLSearchParams(window.location.search).get("search")?.trim() ?? "";
const startQueue = incomingSearch ? "active" : "mine";
searchInput.value = incomingSearch;
searchInput.dispatchEvent(new Event("input"));
for (const button of queueFilter.querySelectorAll(".segmented__btn")) {
    button.setAttribute("aria-pressed", String(button.dataset.value === startQueue));
}
table.showState("loading");
table.setFilters({ queue: startQueue, search: incomingSearch, supplierId: "", stage: "" });

loadLookups();
loadLog();
