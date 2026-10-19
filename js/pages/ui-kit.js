import { initCharCounters } from "../components/char-counter.js";
import { initChoiceGroups } from "../components/choice-group.js";
import { initSegmented, setFilterCount } from "../components/segmented.js";
import { initSearch } from "../components/search.js";
import { initTabs } from "../components/tabs.js";
import { createPagination } from "../components/pagination.js";
import { showToast, showSaveStatus } from "../components/notifications.js";

// Show the current value of each colour token next to its swatch, read
// straight from css/variables.css so the UI kit never goes out of date.
const rootStyles = getComputedStyle(document.documentElement);

document.querySelectorAll("[data-token]").forEach(el => {
    el.textContent = rootStyles.getPropertyValue(el.dataset.token).trim().toUpperCase();
});

initCharCounters();
initChoiceGroups();
initSegmented();
initSearch();
initTabs();

// Fake data for the navigation molecule demos
const fakeNcrs = [
    { owner: "me", status: "active" }, { owner: "me", status: "active" },
    { owner: "me", status: "active" }, { owner: "me", status: "active" },
    ...Array.from({ length: 14 }, () => ({ owner: "other", status: "active" })),
    ...Array.from({ length: 9 }, () => ({ owner: "other", status: "closed" }))
];
const queueCounts = {
    mine: fakeNcrs.filter(n => n.owner === "me" && n.status === "active").length,
    active: fakeNcrs.filter(n => n.status === "active").length,
    closed: fakeNcrs.filter(n => n.status === "closed").length
};
document.querySelectorAll("#kit-queue .segmented__btn").forEach(button => {
    setFilterCount(button, queueCounts[button.dataset.value]);
});

const showResult = (id, text) => { document.getElementById(id).textContent = text; };

document.getElementById("kit-queue").addEventListener("filterchange", event => {
    showResult("kit-queue-result", `Showing: ${event.detail.value}`);
});
document.getElementById("kit-types").addEventListener("filterchange", event => {
    showResult("kit-types-result", `Showing: ${event.detail.values.join(", ") || "everything"}`);
});
document.querySelectorAll("[data-kit-search]").forEach(form => {
    form.addEventListener("search", event => {
        showResult(form.dataset.kitSearch, event.detail.query ? `Searched for: ${event.detail.query}` : "Search cleared");
    });
});

const pagerResult = page => showResult("kit-pager-result", `Loaded page ${page}`);
createPagination(document.getElementById("kit-pager"), { page: 1, pageSize: 10, total: 47 }, pagerResult);
createPagination(document.getElementById("kit-pager-long"), { page: 6, pageSize: 10, total: 240 });
createPagination(document.getElementById("kit-pager-one"), { page: 1, pageSize: 10, total: 7 });
createPagination(document.getElementById("kit-pager-empty"), { page: 1, pageSize: 10, total: 0 });

// Working buttons for the toast and save-status demos
document.querySelectorAll("[data-kit-toast]").forEach(button => {
    button.addEventListener("click", () => {
        const type = button.dataset.kitToast;
        showToast(type === "error" ? "Could not save. Check the messages on the form" : "Changes saved", type);
    });
});

document.querySelectorAll("[data-kit-save]").forEach(button => {
    button.addEventListener("click", () => {
        showSaveStatus(document.getElementById("kit-save-status"), button.dataset.kitSave);
    });
});
