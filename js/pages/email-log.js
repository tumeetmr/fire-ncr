// The Users page Email log tab (P3-7): the last 50 emails the app sent, with the Ethereal preview
// link when there is one. Loaded the first time the tab is opened, and again with Refresh.
// Administrators only, like the rest of the page (js/services/access.js PAGE_ROLES).
import { listEmailLog } from "../services/user-service.js";
import { initTabs } from "../components/tabs.js";
import { createTableControls } from "../components/table-controls.js";
import { buildEmailLogRow, matchesEmail } from "../components/email-log-row.js";
import { button } from "../utils/dom.js";

const tabs = document.querySelector("#users-tabs");
const statusSelect = document.querySelector("#email-status-select");
const refreshButton = document.querySelector("#email-log-refresh");

const STATUS_ORDER = ["failed", "sent"];

const table = createTableControls({
    table: document.querySelector("#email-table"),
    pager: document.querySelector("#email-pager"),
    pageSize: 10,
    columns: 5,
    sort: { key: "time", dir: "desc" },
    sorters: {
        time: email => email.emlCreatedAt,
        to: email => email.emlTo.toLowerCase(),
        status: email => STATUS_ORDER.indexOf(email.emlStatus)
    },
    matches: matchesEmail,
    renderRow: buildEmailLogRow,
    states: {
        loading: () => ["Loading emails…"],
        empty: () => ["No emails yet. They are sent when an NCR moves to the next group, and when someone is added."],
        noMatches: () => ["No emails match this filter. ", button("Show all", "btn btn--secondary", clearFilter)],
        error: () => ["Could not load the email log. ", button("Retry", "btn btn--secondary", load)]
    }
});

function clearFilter() {
    statusSelect.value = "";
    table.setFilters({ status: "" });
}

statusSelect.addEventListener("change", () => table.setFilters({ status: statusSelect.value }));

let loaded = false;
async function load() {
    loaded = true;
    table.showState("loading");
    refreshButton.disabled = true;
    const res = await listEmailLog();
    refreshButton.disabled = false;
    if (!res.ok) return table.showState("error");
    table.setRows(res.data);
}

refreshButton.addEventListener("click", load);
tabs.addEventListener("tabchange", event => {
    if (event.detail.tab.id === "tab-email" && !loaded) load();
});

table.showState("loading");
initTabs();
