import { listNcrs, getLookups } from "../services/ncr-service.js";
import { initSearch } from "../components/search.js";
import { openModal } from "../components/modal.js";
import { createTableControls } from "../components/table-controls.js";
import { buildCatalog, buildCatalogRow, matchesCatalog, exportCatalogCsv } from "../components/catalog-row.js";
import { initAddProductForm } from "../components/add-product-form.js";
import { showToast } from "../components/notifications.js";

const searchInput = document.querySelector("#catalog-search-input");
const categorySelect = document.querySelector("#category-select");
const supplierSelect = document.querySelector("#catalog-supplier-select");
const exportButton = document.querySelector("#export-csv");
const addButton = document.querySelector("#add-product");
const dialog = document.querySelector("#add-product-modal");

initSearch();

let items = [];
let lookups = null;

function messageButton(text, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn--secondary";
    button.textContent = text;
    button.addEventListener("click", onClick);
    return button;
}

const table = createTableControls({
    table: document.querySelector("#catalog-table"),
    pager: document.querySelector("#pager"),
    pageSize: 10,
    columns: 4,
    sort: { key: "name", dir: "asc" },
    sorters: {
        name: item => item.name,
        category: item => item.kind,
        ncrs: item => item.ncrCount
    },
    matches: matchesCatalog,
    renderRow: buildCatalogRow,
    states: {
        loading: () => ["Loading suppliers and products…"],
        empty: () => ["No suppliers or products yet. ", messageButton("Add product", openAddProduct)],
        noMatches: () => ["Nothing matches your filters. ", messageButton("Clear filters", clearFilters)],
        error: () => ["Could not load suppliers and products. ", messageButton("Retry", load)]
    },
    onChange: () => {
        exportButton.disabled = table.getFiltered().length === 0;
    }
});

// == Filters

searchInput.addEventListener("input", () => table.setFilters({ search: searchInput.value.trim() }));
document.querySelector("#catalog-search").addEventListener("search", event => table.setFilters({ search: event.detail.query }));
categorySelect.addEventListener("change", () => table.setFilters({ category: categorySelect.value }));
supplierSelect.addEventListener("change", () => table.setFilters({ supplierId: supplierSelect.value }));

function clearFilters() {
    searchInput.value = "";
    searchInput.dispatchEvent(new Event("input")); // so the clear button hides
    categorySelect.value = "";
    supplierSelect.value = "";
    table.setFilters({ search: "", category: "", supplierId: "" });
}

exportButton.addEventListener("click", () => exportCatalogCsv(table.getFiltered()));

// == Add product. There is no endpoint to create a product yet (see
// docs/api-contract.md), so the new row lives in this page until it reloads.

const form = initAddProductForm({
    dialog,
    getProducts: () => lookups?.products ?? [],
    onSave(product) {
        const saved = { Id: `new-${Date.now()}`, ...product };
        lookups.products.push(saved);
        items.push({ kind: "Product", id: saved.Id, name: saved.prodDescription, sap: saved.prodSAPNumber, suppliers: [], ncrCount: 0 });
        table.setRows(items);
        showToast(`Product ${saved.prodSAPNumber} added (not saved to the server yet)`, "success");
    }
});

function openAddProduct() {
    form.reset();
    openModal(dialog, { opener: addButton });
}
addButton.addEventListener("click", openAddProduct);
// "Add product" is useless until the existing SAP numbers are known
addButton.disabled = true;

// == Load

async function load() {
    table.showState("loading");
    const [lookupRes, ncrRes] = await Promise.all([getLookups(), listNcrs()]);
    if (!lookupRes.ok || !ncrRes.ok) {
        table.showState("error");
        return;
    }

    lookups = lookupRes.data;
    items = buildCatalog(lookups, ncrRes.data);
    supplierSelect.replaceChildren(new Option("All suppliers", ""), ...lookups.suppliers.map(s => new Option(s.supName, s.Id)));
    addButton.disabled = false;
    table.setRows(items);
}

table.setFilters({ search: "", category: "", supplierId: "" });
load();
