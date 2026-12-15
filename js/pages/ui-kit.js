import { initCharCounters } from "../components/char-counter.js";
import { initChoiceGroups } from "../components/choice-group.js";
import { initSegmented, setFilterCount } from "../components/segmented.js";
import { initSearch } from "../components/search.js";
import { initTabs } from "../components/tabs.js";
import { createPagination } from "../components/pagination.js";
import { initModals, closeModal } from "../components/modal.js";
import { confirmSend } from "../components/send-confirm.js";
import { initMenu } from "../components/menu.js";
import { buildField } from "../components/form-fields.js";
import { setupSearchablePicker } from "../components/searchable-picker.js";
import { showToast, showSaveStatus, SAVE_STATUS } from "../components/notifications.js";
import { createTableControls } from "../components/table-controls.js";
import { buildNcrRow } from "../components/ncr-log-row.js";
import { STAGES, STAGE_DISPLAY_STATUS, DISPLAY_STATUSES } from "../utils/workflow.js";
import { initReportPreviews } from "../components/report-preview.js";
import { renderReport } from "../components/report-pages.js";
import { initAttachmentsPanel } from "../components/attachments-panel.js";
import { createDemoAttachmentService } from "../services/fake-upload-service.js";
import { buildCatalog, buildCatalogRow, matchesCatalog, exportCatalogCsv } from "../components/catalog-row.js";
import { initAddProductForm } from "../components/add-product-form.js";
import { createSapCheck } from "../components/sap-check.js";
import { setupAutosave, clearDraft } from "../components/draft-autosave.js";
import { openDraftPrompt } from "../components/draft-prompt.js";
import { buildDraftRow } from "../components/draft-row.js";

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
initReportPreviews();

// C-048: a completed Supplier NCR that failed re-inspection, so every report box is filled
const reportSample = document.querySelector("#c-048-report-page-paper .report-preview__pages");
if (reportSample) {
    renderReport(reportSample, {
        Id: 3,
        ncrNumber: "2026-003",
        ncrStatus: "Closed",
        ncrProcessType: "Supplier or Rec-Insp",
        ncrSupplierId: 1,
        ncrPOProductionNo: "PO-44821",
        ncrSalesOrderNo: "SO-10233",
        ncrQualityDate: "2026-12-01",
        ncrDefectDescription: "Four shafts measured above the permitted runout tolerance at the coupling end.",
        ncrQuantityReceived: 40,
        ncrQuantityDefective: 4,
        ncrItemMarked: 1,
        ncrEngineeringRequired: 1,
        qualityUser: { usrFirstName: "Morgan", usrLastName: "Lee" },
        supplier: { supName: "Acme Fasteners Inc." },
        product: { prodSAPNumber: "4001872", prodDescription: "Drive shaft" },
        isoDocument: {
            isoDocumentNo: "OPS-00011",
            isoTitle: "Non-Conformance Report",
            isoRevisionNo: "013",
            isoDocumentDate: "2013-08-12",
            isoRevisionDate: "2020-07-14",
            isoApprovedBy: "L. Pentland, Operations Manager"
        },
        engineering: {
            engineerUser: { usrFirstName: "Alex", usrLastName: "Chen" },
            engDate: "2026-12-02",
            engDisposition: "Rework",
            engDispositionSteps: "Rework the coupling end and verify runout against the drawing.",
            engCustomerNotify: 1,
            engDrawingUpdate: 0,
            engOriginalRev: "B",
            engUpdatedRev: "B",
            engRevisionDate: "2026-12-02"
        },
        purchasing: {
            purDecision: "Rework In-House",
            purCARRaised: 1,
            purCARNumber: "CAR-0142",
            purFollowUpRequired: 1,
            purFollowUpType: "Supplier corrective action",
            purFollowUpDate: "2026-12-18",
            purReturnRequested: 1,
            purRMANumber: "RMA-5521",
            purCarrierName: "Purolator",
            purCarrierAccountNo: "448120",
            purDisposeOnSite: 0,
            purReplacementDate: "2026-12-15",
            purSapReturnDone: 1,
            purCreditExpected: 0,
            purBillSupplier: 1,
            managerUser: { usrFirstName: "Taylor", usrLastName: "Brooks" },
            purDate: "2026-12-03"
        },
        closeout: {
            cloReinspectAcceptable: 0,
            inspectorUser: { usrFirstName: "Morgan", usrLastName: "Lee" },
            cloInspectDate: "2026-12-04"
        },
        replacement: { ncrNumber: "2026-031" }
    }, [
        { Id: 1, attType: "Picture", attFileName: "shaft-runout.jpg", attLocation: new URL("/assets/images/crossfire-logo.png", location.href).href, attDescription: "Dial indicator at the coupling end", attUploadedDate: "2026-12-01T15:00:00Z" },
        { Id: 2, attType: "Document", attFileName: "inspection-report.pdf", attLocation: "https://example.com/files/inspection-report.pdf", attUploadedDate: "2026-12-01T15:05:00Z" },
        { Id: 3, attType: "Video Link", attLocation: "https://www.example.com/watch?v=runout-test", attUploadedDate: "2026-12-02T14:00:00Z" }
    ]);
}
initAttachmentsPanel(document.querySelector("[data-attachments-panel]"), { service: createDemoAttachmentService() });
document.querySelectorAll("[data-menu]").forEach(initMenu);

// Searchable picker demo, with a few fake suppliers
const kitPicker = buildField({ name: "kitSupplier", label: "Supplier Name", type: "select", required: true, placeholder: "Select a supplier" });
document.querySelector("[data-kit-picker]").append(kitPicker);
setupSearchablePicker({
    field: kitPicker,
    items: ["Acme Steel", "Niagara Steel Supply", "Great Lakes Castings", "Welland Fasteners"].map((supName, i) => ({ Id: i + 1, supName })),
    getLabel: (supplier) => supplier.supName
});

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

// == C-043 / C-059: the NCR log table with fake rows

const FAKE_SUPPLIERS = [
    { Id: 1, supName: "Acme Fasteners Inc.", item: "M8 hex bolt, zinc plated", sap: "4001872" },
    { Id: 2, supName: "Lakeshore Coatings", item: "Powder coat finish primer", sap: "6200115" },
    { Id: 3, supName: "Delta Machining Ltd.", item: "Brass bushing sleeve 14 mm ID", sap: "4400210" },
    { Id: 4, supName: "Northern Steel", item: "Vibrating screen side plate", sap: "004512" }
];
const FAKE_DEFECTS = ["Thread pitch out of tolerance", "Primer viscosity out of range", "Wrong batch label on drums", "Bore undersize on received lot", "Holes drilled 3 mm off centre"];

// 28 NCRs, newest first; every 5th is closed and the rest are spread over the four stages (close-out included)
const fakeLog = Array.from({ length: 28 }, (_, i) => {
    const n = 28 - i;
    const supplier = FAKE_SUPPLIERS[i % FAKE_SUPPLIERS.length];
    const closed = i % 5 === 4;
    const day = String(n).padStart(2, "0");
    return {
        Id: n,
        ncrNumber: `2026-${String(n).padStart(3, "0")}`,
        ncrStatus: closed ? "Closed" : "Active",
        ncrStage: closed ? "Quality Close-out" : STAGES[i % STAGES.length],
        ncrPurchasingComplete: closed,
        ncrCloseoutComplete: closed,
        ncrIsDraft: 0,
        displayStatus: closed ? "Closed" : STAGE_DISPLAY_STATUS[STAGES[i % STAGES.length]],
        supplier: { Id: supplier.Id, supName: supplier.supName },
        product: { prodDescription: supplier.item, prodSAPNumber: supplier.sap },
        ncrQuantityReceived: 100 + i,
        ncrQuantityDefective: 3 + (i % 9),
        ncrDefectDescription: FAKE_DEFECTS[i % FAKE_DEFECTS.length],
        ncrQualityDate: `2026-09-${day}`,
        ncrCreatedAt: `2026-09-${day}T09:00:00Z`,
        replacement: null
    };
});

const kitQueues = {
    mine: ncr => ncr.ncrStatus === "Active" && ncr.ncrStage === "Quality",
    active: ncr => ncr.ncrStatus === "Active",
    closed: ncr => ncr.ncrStatus === "Closed"
};
const kitQueue = document.getElementById("kit-log-queue");
const kitSearch = document.getElementById("kit-log-search-input");
const kitSupplier = document.getElementById("kit-log-supplier");
const kitStage = document.getElementById("kit-log-stage");
const kitSort = document.getElementById("kit-log-sort");

kitSupplier.append(...FAKE_SUPPLIERS.map(s => new Option(s.supName, s.Id)));
kitStage.append(...DISPLAY_STATUSES.map(status => new Option(status, status)));
kitQueue.querySelectorAll(".segmented__btn").forEach(button => {
    setFilterCount(button, fakeLog.filter(kitQueues[button.dataset.value]).length);
});

const kitLog = createTableControls({
    table: document.getElementById("kit-log-table"),
    pager: document.getElementById("kit-log-pager"),
    pageSize: 5,
    columns: 6,
    sort: { key: "created", dir: "desc" },
    sorters: {
        number: ncr => ncr.ncrNumber,
        supplier: ncr => ncr.supplier.supName,
        status: ncr => DISPLAY_STATUSES.indexOf(ncr.displayStatus),
        created: ncr => `${ncr.ncrQualityDate} ${ncr.ncrCreatedAt}`
    },
    matches(ncr, { queue, search, supplierId, status }) {
        if (!kitQueues[queue](ncr)) return false;
        if (supplierId && String(ncr.supplier.Id) !== supplierId) return false;
        if (status && ncr.displayStatus !== status) return false;
        const haystack = [ncr.ncrNumber, ncr.supplier.supName, ncr.product.prodSAPNumber, ncr.product.prodDescription].join(" ").toLowerCase();
        return !search || haystack.includes(search.toLowerCase());
    },
    renderRow: ncr => buildNcrRow(ncr),
    states: {
        loading: () => ["Loading NCRs…"],
        empty: () => ["No NCRs yet. ", Object.assign(document.createElement("a"), { href: "#c-043-ncr-log-table", textContent: "Create one" })],
        noMatches: () => ["No NCRs match your filters."],
        error: () => ["Could not load NCRs. ", Object.assign(document.createElement("button"), {
            type: "button", className: "btn btn--secondary", textContent: "Retry",
            onclick: () => kitLog.setRows(fakeLog)
        })]
    },
    onChange() {
        const { key, dir } = kitLog.getSort();
        kitSort.value = [...kitSort.options].some(o => o.value === `${key}-${dir}`) ? `${key}-${dir}` : "";
    }
});

kitLog.setFilters({ queue: "mine", search: "", supplierId: "", status: "" });
kitLog.setRows(fakeLog);

kitQueue.addEventListener("filterchange", event => kitLog.setFilters({ queue: event.detail.value }));
kitSearch.addEventListener("input", () => kitLog.setFilters({ search: kitSearch.value.trim() }));
kitSupplier.addEventListener("change", () => kitLog.setFilters({ supplierId: kitSupplier.value }));
kitStage.addEventListener("change", () => kitLog.setFilters({ status: kitStage.value }));
kitSort.addEventListener("change", () => kitLog.setSort(...kitSort.value.split("-")));

document.querySelectorAll("[data-kit-log-state]").forEach(button => {
    button.addEventListener("click", () => {
        const state = button.dataset.kitLogState;
        if (state === "rows") kitLog.setRows(fakeLog);
        else if (state === "empty") kitLog.setRows([]);
        else if (state === "noMatches") {
            kitLog.setRows(fakeLog);
            kitSearch.value = "zzzz";
            kitLog.setFilters({ search: "zzzz" });
        } else kitLog.showState(state);
    });
});

// == C-044 suppliers and products table, C-046 add-product form, C-058 SAP check

const FAKE_PRODUCTS = [
    { Id: 1, prodSAPNumber: "004512", prodDescription: "Vibrating screen side plate" },
    { Id: 2, prodSAPNumber: "004530", prodDescription: "Vibrating screen end plate" },
    ...Array.from({ length: 14 }, (_, i) => ({
        Id: i + 3,
        prodSAPNumber: String(4600 + i * 7).padStart(6, "0"),
        prodDescription: ["Hex bolt M8", "Brass bushing sleeve", "Powder coat primer", "Drive shaft collar", "Wear liner"][i % 5] + ` type ${i + 1}`
    }))
];
const fakeLookups = { products: FAKE_PRODUCTS, suppliers: FAKE_SUPPLIERS.map(({ Id, supName }) => ({ Id, supName })) };
const fakeCatalogNcrs = FAKE_PRODUCTS.map((product, i) => ({
    product, supplier: i % 3 === 2 ? null : fakeLookups.suppliers[i % fakeLookups.suppliers.length]
}));
const fakeCatalog = buildCatalog(fakeLookups, fakeCatalogNcrs);

const catSearch = document.getElementById("kit-cat-search-input");
const catCategory = document.getElementById("kit-cat-category");
const catSupplier = document.getElementById("kit-cat-supplier");
const catExport = document.getElementById("kit-cat-export");
catSupplier.append(...fakeLookups.suppliers.map(s => new Option(s.supName, s.Id)));

const kitCatalog = createTableControls({
    table: document.getElementById("kit-cat-table"),
    pager: document.getElementById("kit-cat-pager"),
    pageSize: 5,
    columns: 4,
    sort: { key: "name", dir: "asc" },
    sorters: { name: item => item.name, category: item => item.kind, ncrs: item => item.ncrCount },
    matches: matchesCatalog,
    renderRow: buildCatalogRow,
    states: {
        loading: () => ["Loading suppliers and products…"],
        empty: () => ["No suppliers or products yet."],
        noMatches: () => ["Nothing matches your filters."],
        error: () => ["Could not load suppliers and products. ", Object.assign(document.createElement("button"), {
            type: "button", className: "btn btn--secondary", textContent: "Retry",
            onclick: () => kitCatalog.setRows(fakeCatalog)
        })]
    },
    onChange: () => { catExport.disabled = kitCatalog.getFiltered().length === 0; }
});
kitCatalog.setFilters({ search: "", category: "", supplierId: "" });
kitCatalog.setRows(fakeCatalog);

catSearch.addEventListener("input", () => kitCatalog.setFilters({ search: catSearch.value.trim() }));
catCategory.addEventListener("change", () => kitCatalog.setFilters({ category: catCategory.value }));
catSupplier.addEventListener("change", () => kitCatalog.setFilters({ supplierId: catSupplier.value }));
catExport.addEventListener("click", () => exportCatalogCsv(kitCatalog.getFiltered()));

document.querySelectorAll("[data-kit-cat-state]").forEach(button => {
    button.addEventListener("click", () => {
        const state = button.dataset.kitCatState;
        if (state === "rows") kitCatalog.setRows(fakeCatalog);
        else if (state === "empty") kitCatalog.setRows([]);
        else if (state === "noMatches") {
            kitCatalog.setRows(fakeCatalog);
            catSearch.value = "zzzz";
            kitCatalog.setFilters({ search: "zzzz" });
        } else kitCatalog.showState(state);
    });
});

const kitAddDialog = document.getElementById("kit-add-product");
const kitAddForm = initAddProductForm({
    dialog: kitAddDialog,
    getProducts: () => FAKE_PRODUCTS,
    onSave: product => showResult("kit-add-product-result", `Saved ${product.prodSAPNumber} (demo only, nothing was saved)`)
});
document.querySelectorAll('[data-modal-open="kit-add-product"]').forEach(button => {
    button.addEventListener("click", () => kitAddForm.reset());
});

const sapDemo = document.getElementById("kit-sap-demo");
createSapCheck({
    input: sapDemo,
    error: document.getElementById("kit-sap-demo-error"),
    saveButton: document.getElementById("kit-sap-demo-save"),
    getProducts: () => FAKE_PRODUCTS
});

initModals();
document.querySelector("[data-kit-modal-confirm]").addEventListener("click", () => {
    closeModal();
    showResult("kit-modal-result", "NCR closed (demo only, nothing was saved)");
});

const sendConfirmDemo = document.querySelector("[data-kit-send-confirm]");
sendConfirmDemo.addEventListener("click", async () => {
    const sent = await confirmSend({
        section: "Quality",
        destination: "Engineering",
        items: [
            { label: "Identify Process Applicable", value: "Supplier or Rec-Insp" },
            { label: "Supplier Name", value: "Elexar Inc." },
            { label: "Quantity Received", value: "40" },
            { label: "Quantity Defective", value: "4" },
            { label: "Description of Defect", value: "Holes drilled 3 mm off centre on four plates.", long: true }
        ],
        opener: sendConfirmDemo
    });
    showResult("kit-modal-result", sent ? "Sent to Engineering (demo only, nothing was saved)" : "Cancelled, nothing was sent");
});

// == C-056: draft autosave and the continue-or-new dialog

const autosaveForm = document.getElementById("kit-autosave-form");
const autosaveText = document.getElementById("kit-autosave-text");
const autosaveStatus = document.getElementById("kit-autosave-status");
const autosaveOffline = document.getElementById("kit-autosave-offline");
const AUTOSAVE_DEMO_ID = "kit-demo";

const kitAutosave = setupAutosave({
    form: autosaveForm,
    id: AUTOSAVE_DEMO_ID,
    collect: () => ({ ncrDefectDescription: autosaveText.value }),
    // Stands in for the server draft save
    saveRemote: async () => ({ ok: !autosaveOffline.checked }),
    onStatus: (status, iso, keptLocally) => showSaveStatus(autosaveStatus, status,
        status === SAVE_STATUS.DRAFT_SAVED ? `at ${new Date(iso).toLocaleTimeString()}` : keptLocally ? "(kept on this device)" : "")
});
document.getElementById("kit-autosave-save").addEventListener("click", kitAutosave.saveNow);
clearDraft(AUTOSAVE_DEMO_ID);

const kitDrafts = () => [
    {
        Id: 998,
        ncrNumber: "2026-998",
        supplier: { supName: "Example Supplier" },
        product: { prodDescription: "Example product" },
        ncrCreatedAt: new Date().toISOString(),
        ncrUpdatedAt: new Date().toISOString()
    },
    {
        Id: 999,
        ncrNumber: "2026-999",
        ncrDefectDescription: "Only a defect description so far",
        ncrCreatedAt: new Date().toISOString()
    }
];

// Fake delete for the demo: nothing is sent to the server.
const kitDelete = async () => ({ ok: true });

document.getElementById("kit-draft-prompt-open").addEventListener("click", event => {
    openDraftPrompt(kitDrafts(), {
        opener: event.currentTarget,
        onDelete: kitDelete,
        onContinue: () => { closeModal(); showResult("kit-draft-prompt-result", "Continue draft (demo only, nothing opened)"); },
        onStartNew: () => { closeModal(); showResult("kit-draft-prompt-result", "Start new (demo only, nothing opened)"); }
    });
});

document.getElementById("kit-draft-prompt-empty").addEventListener("click", event => {
    openDraftPrompt([], {
        opener: event.currentTarget,
        onStartNew: () => { closeModal(); showResult("kit-draft-prompt-result", "Start new (demo only, nothing opened)"); }
    });
});

// Draft row molecule: one row that deletes, one whose delete fails.
const [okDraft, failDraft] = kitDrafts();
const kitRows = document.getElementById("kit-draft-rows");
kitRows.append(
    buildDraftRow(okDraft, {
        onContinue: () => showResult("kit-draft-row-result", "Continue (demo only)"),
        onDelete: async () => { showResult("kit-draft-row-result", "Deleted (demo only, the row stays)"); return { ok: true }; }
    }),
    buildDraftRow(failDraft, {
        onContinue: () => showResult("kit-draft-row-result", "Continue (demo only)"),
        onDelete: async () => ({ ok: false, message: "The server could not be reached." })
    })
);
