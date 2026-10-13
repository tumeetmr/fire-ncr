import { getLookups } from "../services/ncr-service.js";

const id = new URLSearchParams(window.location.search).get("id");
const isEdit = Boolean(id);
const breadcrumbElement = document.querySelector("#breadcrumb-number");

if (isEdit) {
    breadcrumbElement.textContent = `Edit NCR ${id}`;
}

const YES_NO = [{ value: "true", label: "Yes" }, { value: "false", label: "No" }];

const QUALITY_FIELDS = [
    { name: "ncrNumber", label: "NCR No.", readonly: true, placeholder: "Assigned when saved" },
    {
        name: "ncrProcessType", label: "Identify Process Applicable", type: "choice", required: true,
        options: [
            { value: "Supplier or Rec-Insp", label: "Supplier or Rec-Insp" },
            { value: "WIP (Production Order)", label: "WIP (Production Order)" }
        ]
    },
    { name: "ncrSupplierId", label: "Supplier Name", type: "select", required: true, placeholder: "e.g. Select a supplier", help: "Not needed for WIP (Production Order)" },
    { name: "ncrPOProductionNo", label: "PO or Prod. No.", required: true, placeholder: "e.g. PO-44821", help: "Typed by hand" },
    { name: "ncrSalesOrderNo", label: "Sales Order No.", required: true, placeholder: "e.g. SO-10233" },
    { name: "ncrProductId", label: "Description of Item (including SAP No.)", type: "select", required: true, placeholder: "e.g. Search by SAP No. or description" },
    { name: "ncrQuantityReceived", label: "Quantity Received", type: "number", required: true, placeholder: "e.g. 40" },
    { name: "ncrQuantityDefective", label: "Quantity Defective", type: "number", required: true, placeholder: "e.g. 4", help: "Not more than the quantity received" },
    { name: "ncrDefectDescription", label: "Description of Defect", type: "textarea", required: true, placeholder: "e.g. Holes drilled 3 mm off centre on four plates." },
    { name: "ncrItemMarked", label: "Item marked Nonconforming", type: "choice", required: true, options: YES_NO },
    { name: "ncrEngineeringRequired", label: "Engineering required", type: "choice", required: true, options: YES_NO, value: "true" },
    { name: "ncrQualityUserId", label: "Quality Representative's Name", type: "select", required: true, placeholder: "e.g. Select a quality representative" },
    { name: "ncrQualityDate", label: "Date", type: "date", required: true }
];

const TEXT_FIELDS = ["ncrPOProductionNo", "ncrSalesOrderNo", "ncrDefectDescription"];
const NUMBER_FIELDS = ["ncrQuantityReceived", "ncrQuantityDefective"];
const SELECT_FIELDS = ["ncrSupplierId", "ncrProductId", "ncrQualityUserId"];
const YES_NO_FIELDS = ["ncrItemMarked", "ncrEngineeringRequired"];

function stateClass(required, readonly) {
    if (readonly) return "is-readonly";
    return required ? "is-required" : "is-optional";
}

function helpText(id, help) {
    const small = document.createElement("small");
    small.id = id;
    small.className = "helper-text";
    small.textContent = help;
    return small;
}

function buildField({ name, label, type = "text", required = false, readonly = false, placeholder = "", help = "" }) {
    const wrap = document.createElement("div");
    wrap.className = `form-field ${stateClass(required, readonly)}`;

    let input;
    if (type === "textarea") {
        input = document.createElement("textarea");
        input.rows = 4;
    } else {
        input = document.createElement("input");
        input.type = type;
        if (type === "number") {
            input.min = "1";
            input.step = "1";
            input.inputMode = "numeric";
        }
    }
    input.id = `f-${name}`;
    input.name = name;
    input.placeholder = placeholder;
    if (required) input.required = true;
    if (readonly) input.readOnly = true;

    const lab = document.createElement("label");
    lab.htmlFor = input.id;
    lab.textContent = label;

    wrap.append(lab, input);
    if (help) {
        const helpId = `${input.id}-help`;
        input.setAttribute("aria-describedby", helpId);
        wrap.append(helpText(helpId, help));
    }
    return wrap;
}

function buildChoicePair({ name, label, required = false, options, value = "", help = "" }) {
    const wrap = document.createElement("div");
    wrap.className = `choice-pair ${stateClass(required, false)}`;
    wrap.dataset.name = name;
    wrap.setAttribute("role", "group");

    const title = document.createElement("span");
    title.id = `f-${name}-label`;
    title.className = "choice-pair-label";
    title.textContent = label + (required ? " *" : "");
    wrap.setAttribute("aria-labelledby", title.id);

    const row = document.createElement("div");
    row.className = "choice-pair-options";

    for (const option of options) {
        const lab = document.createElement("label");
        lab.className = "choice-pair-option";

        const box = document.createElement("input");
        box.type = "checkbox";
        box.name = name;
        box.value = option.value;
        box.checked = option.value === value;

        lab.append(box, option.label);
        row.append(lab);
    }

    row.addEventListener("change", (e) => {
        if (!e.target.checked) return;
        for (const box of row.querySelectorAll("input")) {
            if (box !== e.target) box.checked = false;
        }
    });

    wrap.append(title, row);
    if (help) wrap.append(helpText(`f-${name}-help`, help));
    return wrap;
}

function readNumber(section, name) {
    const value = section.elements[name]?.value ?? "";
    return value === "" ? null : Number(value);
}

function readCheckedValue(section, name) {
    return section.querySelector(`[name="${name}"]:checked`)?.value ?? null;
}

export function serializeSection(sectionKey) {
    const section = document.querySelector(`[data-section="${sectionKey}"]`);
    if (!section) return {};

    const data = {};

    for (const name of TEXT_FIELDS) {
        data[name] = section.elements[name]?.value.trim() ?? "";
    }

    for (const name of NUMBER_FIELDS) {
        data[name] = readNumber(section, name);
    }

    for (const name of SELECT_FIELDS) {
        data[name] = readNumber(section, name);
    }

    const supplierSearch = section.querySelector('[data-picker-name="ncrSupplierId"] [role="combobox"]');
    if (supplierSearch?.disabled) data.ncrSupplierId = null;

    for (const name of YES_NO_FIELDS) {
        const value = readCheckedValue(section, name);
        data[name] = value === null ? null : value === "true";
    }

    data.ncrProcessType = readCheckedValue(section, "ncrProcessType");

    const dateValue = section.elements.ncrQualityDate?.value ?? "";
    data.ncrQualityDate = dateValue === "" ? null : dateValue;

    return data;
}

function syncSupplier(form, supplierPicker) {
    const field = form.querySelector('[data-picker-name="ncrSupplierId"]');
    const isWip = form.querySelector('[name="ncrProcessType"][value="WIP (Production Order)"]').checked;

    supplierPicker.setDisabled(isWip);
    field.classList.toggle("is-required", !isWip);
    field.classList.toggle("is-readonly", isWip);
}

/* Text box that filters a list as you type (ARIA combobox pattern).
   The chosen Id goes in a hidden input with the field's name so the
   form submits it the same way a <select> would. */
function buildSearchablePicker({ name, label, required = false, placeholder = "", help = "" }) {
    const wrap = document.createElement("div");
    wrap.className = `form-field ${stateClass(required, false)}`;
    wrap.dataset.pickerName = name;

    const search = document.createElement("input");
    search.type = "text";
    search.id = `f-${name}`;
    search.autocomplete = "off";
    search.placeholder = placeholder;
    search.setAttribute("role", "combobox");
    search.setAttribute("aria-expanded", "false");
    search.setAttribute("aria-autocomplete", "list");
    search.setAttribute("aria-controls", `f-${name}-list`);
    if (required) search.setAttribute("aria-required", "true");

    // Browsers skip validation on hidden inputs, so the save code has to
    // check hidden.required itself.
    const hidden = document.createElement("input");
    hidden.type = "hidden";
    hidden.name = name;
    hidden.required = required;

    const list = document.createElement("ul");
    list.id = `f-${name}-list`;
    list.className = "searchable-picker-list";
    list.setAttribute("role", "listbox");
    list.hidden = true;

    const lab = document.createElement("label");
    lab.htmlFor = search.id;
    lab.textContent = label;

    wrap.append(lab, search, hidden, list);
    if (help) {
        const helpId = `${search.id}-help`;
        search.setAttribute("aria-describedby", helpId);
        wrap.append(helpText(helpId, help));
    }
    return wrap;
}

/* Wires up one picker. Used for both suppliers and products: the list
   and how to label and search each item are passed in. */
function setupSearchablePicker({ field, items, getLabel, getSearchText }) {
    const search = field.querySelector('[role="combobox"]');
    const hidden = field.querySelector('input[type="hidden"]');
    const list = field.querySelector('[role="listbox"]');
    const required = hidden.required;

    let filtered = [];
    let activeIndex = -1;

    function closeList() {
        list.hidden = true;
        search.setAttribute("aria-expanded", "false");
        search.removeAttribute("aria-activedescendant");
        activeIndex = -1;
    }

    function choose(item) {
        search.value = getLabel(item);
        hidden.value = item.Id;
        closeList();
    }

    function render() {
        const query = search.value.trim().toLowerCase();
        filtered = items.filter((item) => getSearchText(item).toLowerCase().includes(query));

        list.replaceChildren();
        activeIndex = -1;
        search.removeAttribute("aria-activedescendant");

        if (filtered.length === 0) {
            const empty = document.createElement("li");
            empty.className = "searchable-picker-empty";
            empty.setAttribute("role", "presentation");
            empty.textContent = "No matches";
            list.append(empty);
        }

        filtered.forEach((item, index) => {
            const option = document.createElement("li");
            option.id = `${list.id}-option-${index}`;
            option.className = "searchable-picker-option";
            option.setAttribute("role", "option");
            option.setAttribute("aria-selected", "false");
            option.textContent = getLabel(item);

            // mousedown + preventDefault keeps focus in the box, so
            // focusout does not close the list before the pick lands.
            option.addEventListener("mousedown", (e) => {
                e.preventDefault();
                choose(item);
            });
            list.append(option);
        });

        list.hidden = false;
        search.setAttribute("aria-expanded", "true");
    }

    function moveActive(step) {
        if (list.hidden) render();
        if (filtered.length === 0) return;

        // Wrap around at either end
        activeIndex += step;
        if (activeIndex < 0) activeIndex = filtered.length - 1;
        if (activeIndex >= filtered.length) activeIndex = 0;

        list.querySelectorAll('[role="option"]').forEach((option, index) => {
            const active = index === activeIndex;
            option.setAttribute("aria-selected", String(active));
            if (active) {
                search.setAttribute("aria-activedescendant", option.id);
                option.scrollIntoView({ block: "nearest" });
            }
        });
    }

    // Typing means the old pick no longer matches the text
    search.addEventListener("input", () => {
        hidden.value = "";
        render();
    });

    search.addEventListener("focus", render);

    search.addEventListener("keydown", (e) => {
        switch (e.key) {
            case "ArrowDown":
                e.preventDefault();
                moveActive(1);
                break;
            case "ArrowUp":
                e.preventDefault();
                moveActive(-1);
                break;
            case "Enter":
                if (list.hidden) break;
                e.preventDefault();
                if (activeIndex >= 0) choose(filtered[activeIndex]);
                break;
            case "Escape":
                if (list.hidden) break;
                e.preventDefault();
                closeList();
                break;
            case "Tab":
                closeList();
                break;
        }
    });

    field.addEventListener("focusout", (e) => {
        if (!field.contains(e.relatedTarget)) closeList();
    });

    return {
        clear() {
            search.value = "";
            hidden.value = "";
            closeList();
        },
        setDisabled(disabled) {
            search.disabled = disabled;
            hidden.required = required && !disabled;
            if (hidden.required) search.setAttribute("aria-required", "true");
            else search.removeAttribute("aria-required");
            if (disabled) this.clear();
        }
    };
}

async function init() {
    const form = document.getElementById("ncr-form");
    const section = form?.querySelector('[data-section="quality"] .field-grid');
    if (!section) return;

    section.append(...QUALITY_FIELDS.map((f) => {
        if (f.type === "choice") return buildChoicePair(f);
        if (f.type === "select") return buildSearchablePicker(f);
        return buildField(f);
    }));

    const res = await getLookups();
    if (!res.ok) return;

    const supplierPicker = setupSearchablePicker({
        field: section.querySelector('[data-picker-name="ncrSupplierId"]'),
        items: res.data.suppliers,
        getLabel: (s) => s.supName,
        getSearchText: (s) => s.supName
    });

    setupSearchablePicker({
        field: section.querySelector('[data-picker-name="ncrProductId"]'),
        items: res.data.products,
        getLabel: (p) => `${p.prodSAPNumber} — ${p.prodDescription}`,
        getSearchText: (p) => `${p.prodSAPNumber} ${p.prodDescription}`
    });

    setupSearchablePicker({
        field: section.querySelector('[data-picker-name="ncrQualityUserId"]'),
        items: res.data.users,
        getLabel: (u) => `${u.usrFirstName} ${u.usrLastName}`,
        getSearchText: (u) => `${u.usrFirstName} ${u.usrLastName} ${u.usrEmail}`
    });

    form.querySelector('[data-name="ncrProcessType"]').addEventListener("change", () => syncSupplier(form, supplierPicker));
    syncSupplier(form, supplierPicker);
}

init();
