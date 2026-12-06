// The NCR log: queue buttons, search, filters, sorting, paging and CSV export.
import { listNcrs, getLookups } from "../services/ncr-service.js";
import { getCurrentUser } from "../services/auth-service.js";
import { initSegmented, setFilterCount, setPressed } from "../components/segmented.js";
import { initSearch } from "../components/search.js";
import { createTableControls } from "../components/table-controls.js";
import { buildNcrRow } from "../components/ncr-log-row.js";
import { confirmDeleteDraft } from "../components/draft-prompt.js";
import { DRAFTS_CHANGED } from "../components/draft-autosave.js";
import { showToast, showPendingToast } from "../components/notifications.js";
import { DISPLAY_STATUSES, stagesForUser } from "../utils/workflow.js";
import { ncrLabel } from "../utils/formatters.js";
import { button } from "../utils/dom.js";
import { NEW_NCR_URL } from "../utils/paths.js";

const queueFilter = document.querySelector("#queue-filter");
const searchForm = document.querySelector("#log-search");
const searchInput = document.querySelector("#log-search-input");
const supplierSelect = document.querySelector("#supplier-select");
const statusSelect = document.querySelector("#status-select");
const sortSelect = document.querySelector("#sort-select");
const exportButton = document.querySelector("#export-csv");

// The stages the signed-in user works on; "My queue" is the active NCRs waiting at one of them
let myStages = [];

// A row from the drafts request has ncrDraftSection. An Engineering draft is a submitted NCR, so it
// is in the log as well: the copy from the drafts request only shows in "My drafts".
const isDraftRow = (ncr) => Boolean(ncr.ncrDraftSection);
const isSubmitted = (ncr) => !isDraftRow(ncr) && !ncr.ncrIsDraft && ncr.ncrStatus === "Active";

// Each queue button, as a rule in the browser and as GET /api/ncrs filters for the export.
// Drafts come from their own request (?draft=all: unsubmitted NCRs and Engineering drafts) and only show in "My drafts".
const QUEUES = {
    mine: {
        matches: (ncr) => isSubmitted(ncr) && myStages.includes(ncr.ncrStage),
        exportFilters: () => ({ status: "Active", stage: myStages.join(",") })
    },
    drafts: {
        matches: isDraftRow,
        exportFilters: () => ({ draft: "all" })
    },
    active: {
        matches: isSubmitted,
        exportFilters: () => ({ status: "Active" })
    },
    // Every closed NCR: completed, closed early or cancelled (the Status filter tells Closed from Cancelled)
    closed: {
        matches: (ncr) => !isDraftRow(ncr) && ncr.ncrStatus === "Closed",
        exportFilters: () => ({ status: "Closed" })
    }
};
// Old links: "Complete" became Closed; "Awaiting Engineering" / "Awaiting my section" were the same rows as My queue
const QUEUE_ALIASES = { complete: "closed", engineering: "mine", section: "mine" };

// Every NCR the log loaded (drafts included), so a delete can redraw without asking the server again
let allRows = [];

// After a row is removed, focus goes to the heading, so a keyboard user is not left on nothing
function focusHeading() {
    const heading = document.querySelector("#main h1");
    heading.tabIndex = -1;
    heading.focus();
}

async function deleteDraftFromLog(ncr, opener) {
    const result = await confirmDeleteDraft(ncr, { opener });
    if (result.cancelled) return;
    if (!result.ok) {
        showToast(result.message, "error");
        return;
    }

    allRows = allRows.filter((row) => row.Id !== ncr.Id);
    updateCounts();
    table.setRows(allRows);
    // The last draft with that status may be gone, so the Status list may lose it
    table.setFilters({ status: fillStatusOptions(table.getFilters().queue) });
    // The New NCR cue counts only unsubmitted NCRs, not Engineering drafts
    document.dispatchEvent(new CustomEvent(DRAFTS_CHANGED, { detail: { count: allRows.filter((row) => row.ncrIsDraft).length } }));
    showToast(`Draft ${ncrLabel(ncr)} deleted`, "success");
    focusHeading();
}

function searchText(ncr) {
    return [ncr.ncrNumber, ncr.supplier?.supName, ncr.product?.prodSAPNumber, ncr.product?.prodDescription,
        ncr.ncrPOProductionNo, ncr.ncrSalesOrderNo, ncr.ncrDefectDescription].join(" ").toLowerCase();
}

function emptyMessage() {
    if (table.getFilters().queue === "drafts") return ["You have no drafts."];
    const createLink = document.createElement("a");
    createLink.href = NEW_NCR_URL;
    createLink.textContent = "Create one";
    createLink.dataset.roles = "Quality,Administrator"; // hidden for groups that cannot create one
    return ["No NCRs yet. ", createLink];
}

const table = createTableControls({
    table: document.querySelector("#log-table"),
    pager: document.querySelector("#pager"),
    pageSize: 10,
    columns: 6,
    sort: { key: "created", dir: "desc" },
    sorters: {
        number: (ncr) => ncr.ncrNumber,
        supplier: (ncr) => ncr.supplier?.supName ?? "",
        status: (ncr) => DISPLAY_STATUSES.indexOf(ncr.displayStatus),
        // Same day: the one raised later comes first when newest is on top (a draft may have no date yet)
        created: (ncr) => `${ncr.ncrQualityDate ?? ""} ${ncr.ncrCreatedAt}`
    },
    matches(ncr, { queue, search, supplierId, status }) {
        if (!QUEUES[queue]?.matches(ncr)) return false;
        if (supplierId && String(ncr.supplier?.Id) !== supplierId) return false;
        if (status && ncr.displayStatus !== status) return false;
        return !search || searchText(ncr).includes(search.toLowerCase());
    },
    renderRow: (ncr) => buildNcrRow(ncr, { onDeleteDraft: deleteDraftFromLog }),
    states: {
        loading: () => ["Loading NCRs…"],
        empty: emptyMessage,
        noMatches: () => ["No NCRs match your filters. ", button("Clear filters", "btn btn--secondary", clearFilters)],
        error: () => ["Could not load NCRs. ", button("Retry", "btn btn--secondary", loadLog)]
    },
    onChange: syncControls
});

// Keep the phone's "Sort by" list and the Export button in step with the table
function syncControls() {
    const { key, dir } = table.getSort();
    const value = `${key}-${dir}`;
    sortSelect.value = [...sortSelect.options].some((option) => option.value === value) ? value : "";
    exportButton.disabled = table.getFiltered().length === 0;
}

// The numbers on the queue buttons count every NCR, whatever else is filtered
function updateCounts() {
    for (const queueButton of queueFilter.querySelectorAll(".segmented__btn")) {
        const queue = QUEUES[queueButton.dataset.value];
        if (queue) setFilterCount(queueButton, allRows.filter(queue.matches).length);
    }
}

// The Status list offers only the statuses the chosen queue holds, so a pick can always match.
// Returns the status to keep: the one chosen, or "" when this queue has no NCR with it.
function fillStatusOptions(queue) {
    const inQueue = new Set(allRows.filter(QUEUES[queue].matches).map((ncr) => ncr.displayStatus));
    const statuses = DISPLAY_STATUSES.filter((status) => inQueue.has(status));
    const keep = statuses.includes(statusSelect.value) ? statusSelect.value : "";
    statusSelect.replaceChildren(new Option("All statuses", ""), ...statuses.map((status) => new Option(status, status)));
    statusSelect.value = keep;
    return keep;
}

// Keep the chosen queue in the address, so a refresh or a shared link opens the same view
function selectQueue(queue) {
    setPressed(queueFilter, queue);
    table.setFilters({ queue, status: fillStatusOptions(queue) });
    const params = new URLSearchParams(window.location.search);
    params.set("view", queue);
    history.replaceState(null, "", `${window.location.pathname}?${params}`);
}

function clearFilters() {
    searchInput.value = "";
    searchInput.dispatchEvent(new Event("input")); // hides the clear button
    supplierSelect.value = "";
    statusSelect.value = "";
    table.setFilters({ search: "", supplierId: "", status: "" });
    selectQueue("active");
}

// == Filters. The table redraws itself on each change and goes back to page 1.

queueFilter.addEventListener("filterchange", (event) => {
    if (QUEUES[event.detail.value]) selectQueue(event.detail.value);
});

// Search as you type; Enter, Esc and the clear button arrive as "search"
const applySearch = () => table.setFilters({ search: searchInput.value.trim() });
searchInput.addEventListener("input", applySearch);
searchForm.addEventListener("search", applySearch);

supplierSelect.addEventListener("change", () => table.setFilters({ supplierId: supplierSelect.value }));
statusSelect.addEventListener("change", () => table.setFilters({ status: statusSelect.value }));
sortSelect.addEventListener("change", () => {
    const [key, dir] = sortSelect.value.split("-");
    table.setSort(key, dir);
});

// == Export CSV: every row that matches the filters, not only the page on screen.
// The server builds the file (GET /api/ncrs/export); a plain link download sends the sign-in cookie.
exportButton.addEventListener("click", () => {
    const { queue, search, supplierId, status } = table.getFilters();
    const filters = QUEUES[queue].exportFilters();
    if (search) filters.search = search;
    if (supplierId) filters.supplierId = supplierId;
    if (status) filters.displayStatus = status;

    const link = document.createElement("a");
    link.href = `/api/ncrs/export?${new URLSearchParams(filters)}`;
    link.download = "";
    link.click();
});

// == Load

async function loadLookups() {
    const res = await getLookups();
    if (!res.ok) return;
    supplierSelect.append(...res.data.suppliers.map((s) => new Option(s.supName, s.Id)));
}

async function loadLog() {
    table.showState("loading");
    // The log leaves drafts out, so they are asked for on their own and joined to it here
    const [log, drafts] = await Promise.all([listNcrs(), listNcrs({ draft: "all" })]);
    if (!log.ok || !drafts.ok) {
        table.showState("error");
        return;
    }

    allRows = [...log.data, ...drafts.data];
    updateCounts();
    // An empty My queue opens on All active instead
    if (table.getFilters().queue === "mine" && !allRows.some(QUEUES.mine.matches)) selectQueue("active");
    else fillStatusOptions(table.getFilters().queue);
    table.setRows(allRows);
}

// The queue to open on: the one in the address, All active for a search, otherwise My queue
function startQueue(params) {
    const view = QUEUE_ALIASES[params.get("view")] ?? params.get("view");
    if (QUEUES[view]) return view;
    return params.get("search") ? "active" : "mine";
}

async function init() {
    const params = new URLSearchParams(window.location.search);
    const search = params.get("search")?.trim() ?? "";
    myStages = stagesForUser(await getCurrentUser());

    initSegmented();
    initSearch();
    searchInput.value = search;
    searchInput.dispatchEvent(new Event("input"));

    const queue = startQueue(params);
    setPressed(queueFilter, queue);
    table.setFilters({ queue, search, supplierId: "", status: "" });

    await loadLog();
    await loadLookups();
}

// Arriving after a draft was deleted on the edit page: the toast shows, and focus goes to the heading
if (showPendingToast()) focusHeading();
init();
