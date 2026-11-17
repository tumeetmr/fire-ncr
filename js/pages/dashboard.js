import { listNcrs, getLookups } from "../services/ncr-service.js";
import { formatDate } from "../utils/formatters.js";
import { initSegmented, setFilterCount } from "../components/segmented.js";
import { initSearch } from "../components/search.js";
import { getCurrentUser } from "../services/auth-service.js";
import { createTableControls } from "../components/table-controls.js";
import { buildNcrRow, stageInfo, DISPLAY_STATUSES } from "../components/ncr-log-row.js";
import { confirmDeleteDraft } from "../components/draft-prompt.js";
import { DRAFTS_CHANGED } from "../components/draft-autosave.js";
import { showToast, showPendingToast } from "../components/notifications.js";

// No sign-in yet (Prototype 1 is the Quality Rep only), the same placeholder
// person as the app header. "My queue" is the active NCRs waiting on their stage.
const MY_STAGE = "Quality";

const queueFilter = document.querySelector("#queue-filter");
const searchForm = document.querySelector("#log-search");
const searchInput = document.querySelector("#log-search-input");
const supplierSelect = document.querySelector("#supplier-select");
const statusSelect = document.querySelector("#status-select");
const sortSelect = document.querySelector("#sort-select");
const exportButton = document.querySelector("#export-csv");

initSegmented();
initSearch();

// Drafts come from their own request (?draft=mine) and are only in "My drafts"
const QUEUES = {
    drafts: ncr =>
        Boolean(ncr.ncrIsDraft),

    mine: ncr =>
        !ncr.ncrIsDraft &&
        ncr.ncrStatus === "Active" &&
        ncr.ncrStage === MY_STAGE,

    active: ncr =>
        !ncr.ncrIsDraft &&
        ncr.ncrStatus === "Active",

    engineering: ncr =>
        !ncr.ncrIsDraft &&
        ncr.ncrStatus === "Active" &&
        ncr.ncrStage === "Engineering",

    complete: ncr =>
        ncr.ncrStatus === "Closed",

    // Backwards compatibility with existing links
    closed: ncr =>
        ncr.ncrStatus === "Closed"
};

function messageButton(text, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn--secondary";
    button.textContent = text;
    button.addEventListener("click", onClick);
    return button;
}

// Every NCR the log loaded (drafts included), so a delete can redraw without asking the server again
let allRows = [];

// Put focus on the page heading, so a keyboard or screen reader user is not left on a row that is gone
function focusHeading() {
    const heading = document.querySelector("#main h1");
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus();
}

// Delete one of the user's drafts from the log, with the same confirm as the edit page
async function deleteDraftFromLog(ncr, opener) {
    const result = await confirmDeleteDraft(ncr, { opener });
    // Keep draft: the modal already put focus back on the Delete button
    if (result.cancelled) return;
    if (!result.ok) {
        showToast(result.message, "error");
        return;
    }

    allRows = allRows.filter(row => row.Id !== ncr.Id);
    updateCounts(allRows);
    table.setRows(allRows);
    // Tell the navigation how many drafts are left
    document.dispatchEvent(new CustomEvent(DRAFTS_CHANGED, { detail: { count: allRows.filter(QUEUES.drafts).length } }));
    showToast(`Draft ${ncr.ncrNumber ?? ncr.Id} deleted`, "success");
    focusHeading();
}

const table = createTableControls({
    table: document.querySelector("#log-table"),
    pager: document.querySelector("#pager"),
    pageSize: 10,
    columns: 6,
    sort: { key: "created", dir: "desc" },
    sorters: {
        number: ncr => ncr.ncrNumber,
        supplier: ncr => ncr.supplier?.supName ?? "",
        status: ncr => DISPLAY_STATUSES.indexOf(ncr.displayStatus),
        // Same day: the one raised later comes first when newest is on top (a draft may have no date yet)
        created: ncr => `${ncr.ncrQualityDate ?? ""} ${ncr.ncrCreatedAt}`
    },
    matches(ncr, { queue, search, supplierId, status }) {
        if (!QUEUES[queue]?.(ncr)) return false;
        if (supplierId && String(ncr.supplier?.Id) !== supplierId) return false;
        if (status && ncr.displayStatus !== status) return false;
        if (search) {
            const haystack = [ncr.ncrNumber, ncr.supplier?.supName, ncr.product?.prodSAPNumber, ncr.product?.prodDescription,
                ncr.ncrPOProductionNo, ncr.ncrSalesOrderNo, ncr.ncrDefectDescription].join(" ").toLowerCase();
            if (!haystack.includes(search.toLowerCase())) return false;
        }
        return true;
    },
    renderRow: ncr => buildNcrRow(ncr, { myStage: MY_STAGE, onDeleteDraft: deleteDraftFromLog }),
    states: {
        loading: () => ["Loading NCRs…"],
        empty: () => {
            if (table.getFilters().queue === "drafts") return ["You have no drafts. Start an NCR and choose Save draft to keep it here."];
            const createLink = document.createElement("a");
            createLink.href = "/pages/ncr-create.html";
            createLink.textContent = "Create one";
            return ["No NCRs yet. ", createLink];
        },
        noMatches: () => [table.getFilters().queue === "drafts" ? "No drafts match your filters. " : "No NCRs match your filters. ", messageButton("Clear filters", clearFilters)],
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
        const filter = QUEUES[button.dataset.value];

        if (filter) {
            setFilterCount(button, ncrs.filter(filter).length);
        }
    }

    // Update Engineering statistic if the element exists
    const engineeringCount = ncrs.filter(QUEUES.engineering).length;
    const stat = document.querySelector("#engineering-stat-value");

    if (stat) {
        stat.textContent = engineeringCount;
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
    fillSelect(statusSelect, DISPLAY_STATUSES, same, same);
}

// == Filters. The table redraws itself on each change and goes back to page 1.

queueFilter.addEventListener("filterchange", event => {
    const queue = event.detail.value;

    if (!QUEUES[queue]) return;

    table.setFilters({ queue });

    updateQueueUrl(queue);
});

// Existing filters
searchForm.addEventListener("search", event =>
    table.setFilters({ search: event.detail.query })
);

// Search as you type
searchInput.addEventListener("input", () =>
    table.setFilters({ search: searchInput.value.trim() })
);

supplierSelect.addEventListener("change", () =>
    table.setFilters({ supplierId: supplierSelect.value })
);

statusSelect.addEventListener("change", () =>
    table.setFilters({ status: statusSelect.value })
);

sortSelect.addEventListener("change", () => {
    const [key, dir] = sortSelect.value.split("-");
    table.setSort(key, dir);
});

function clearFilters() {
    searchInput.value = "";
    searchInput.dispatchEvent(new Event("input")); // Hide the clear button

    supplierSelect.value = "";
    statusSelect.value = "";

    // Reset all filters and show All active
    table.setFilters({
        queue: "active",
        search: "",
        supplierId: "",
        status: ""
    });

    // Highlight the All active button
    for (const button of queueFilter.querySelectorAll(".segmented__btn")) {
        button.setAttribute(
            "aria-pressed",
            String(button.dataset.value === "active")
        );
    }

    // Update the URL to reflect the selected filter
    updateQueueUrl("active");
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
        ncr.ncrNumber, ncr.supplier?.supName ?? "WIP (Production Order)", ncr.product?.prodDescription, ncr.product?.prodSAPNumber,
        ncr.ncrDefectDescription, ncr.ncrQuantityDefective, ncr.ncrQuantityReceived,
        stageInfo(ncr).label, ncr.displayStatus, formatDate(ncr.ncrQualityDate)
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

    // The log leaves drafts out, so they are asked for on their own and joined to it here
    const [log, drafts] = await Promise.all([listNcrs(), listNcrs({ draft: "mine" })]);

    if (!log.ok || !drafts.ok) {
        table.showState("error");
        return;
    }

    const rows = [...log.data, ...drafts.data];
    allRows = rows;
    const res = { data: rows };

    updateCounts(rows);

    // If My queue is empty, switch to All active
    if (startQueue === "mine" && !res.data.some(QUEUES.mine)) {
        startQueue = "active";

        table.setFilters({ queue: "active" });

        setActiveQueueButton("active");
        updateQueueUrl("active");
    }

    table.setRows(res.data);
}

// == Initial queue and URL handling

let startQueue = "mine";

const incomingSearch =
    new URLSearchParams(window.location.search)
        .get("search")?.trim() ?? "";

// Check whether the user belongs to Engineering
async function isEngineeringUser() {
    const user = await getCurrentUser();

    return Array.isArray(user?.groups) &&
        user.groups.includes("Engineering");
}

// Highlight the selected segmented button
function setActiveQueueButton(queue) {
    for (const button of queueFilter.querySelectorAll(".segmented__btn")) {
        button.setAttribute(
            "aria-pressed",
            String(button.dataset.value === queue)
        );
    }
}

// Keep the selected queue in the URL
function updateQueueUrl(queue) {
    const params = new URLSearchParams(window.location.search);

    params.set("view", queue);

    history.replaceState(
        {},
        "",
        `${window.location.pathname}?${params.toString()}`
    );
}

// Initialize the NCR log
async function initializeLog() {
    const params = new URLSearchParams(window.location.search);

    const requestedView = params.get("view");

    // Explicit URL filters take priority
    if (requestedView && QUEUES[requestedView]) {
        startQueue = requestedView;
    }
    // Searches default to All active
    else if (incomingSearch) {
        startQueue = "active";
    }
    // Engineering users default to Awaiting Engineering
    else if (await isEngineeringUser()) {
        startQueue = "engineering";
    }
    // Everyone else defaults to My queue
    else {
        startQueue = "mine";
    }

    searchInput.value = incomingSearch;

    setActiveQueueButton(startQueue);

    table.setFilters({
        queue: startQueue,
        search: incomingSearch,
        supplierId: "",
        status: ""
    });

    table.showState("loading");

    await loadLog();

    await loadLookups();
}

// Start the page
// Arriving after a draft was deleted on the edit page: the toast shows, and focus goes to the heading
if (showPendingToast()) focusHeading();
initializeLog();