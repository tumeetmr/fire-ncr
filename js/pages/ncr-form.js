import { getLookups, getNcrById } from "../services/ncr-service.js";
import { formatUserName } from "../utils/formatters.js";

const id = new URLSearchParams(window.location.search).get("id");
const isEdit = Boolean(id);
const breadcrumbElement = document.querySelector("#breadcrumb-number");

function showError(message) {
    let errorElement = document.querySelector("#form-error, [role=\"alert\"]");

    if (!errorElement) {
        errorElement = document.createElement("p");
        errorElement.id = "form-error";
        errorElement.setAttribute("role", "alert");
        const form = document.getElementById("ncr-form");
        form?.before(errorElement);
    }

    errorElement.textContent = message;
    errorElement.hidden = false;
}

/* Fetches the NCR being edited. Returns null (and shows why) if it
   could not be loaded. */
async function loadNcr(id) {
    try {
        const res = await getNcrById(id);
        if (res.ok && res.data) return res.data;

        const message = Object.values(res.errors || {}).join(" ");
        showError(message || "NCR not found.");
    } catch (error) {
        showError("An unexpected error occurred while loading the NCR.");
    }
    return null;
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
    { name: "ncrSupplierId", label: "Supplier Name", type: "select", required: true, placeholder: "Select a supplier", help: "Not needed for WIP (Production Order)" },
    { name: "ncrPOProductionNo", label: "PO or Prod. No.", required: true, placeholder: "PO-44821", help: "Typed by hand" },
    { name: "ncrSalesOrderNo", label: "Sales Order No.", required: true, placeholder: "SO-10233" },
    { name: "ncrProductId", label: "Description of Item (including SAP No.)", type: "select", required: true, placeholder: "Search by SAP No. or description" },
    { name: "ncrQuantityReceived", label: "Quantity Received", type: "number", required: true, placeholder: "40" },
    { name: "ncrQuantityDefective", label: "Quantity Defective", type: "number", required: true, placeholder: "4", help: "Not more than the quantity received" },
    { name: "ncrDefectDescription", label: "Description of Defect", type: "textarea", required: true, placeholder: "Holes drilled 3 mm off centre on four plates." },
    { name: "ncrItemMarked", label: "Item marked Nonconforming", type: "choice", required: true, options: YES_NO },
    { name: "ncrEngineeringRequired", label: "Engineering required", type: "choice", required: true, options: YES_NO, value: "true" },
    { name: "ncrQualityUserId", label: "Quality Representative's Name", type: "select", required: true, placeholder: "Select a person" },
    { name: "ncrQualityDate", label: "Date", type: "date", required: true }
];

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
        // fallback labels a saved pick that is not in the list, e.g. a
        // user who has since been made inactive
        setValue(id, fallback = null) {
            const item = items.find((i) => i.Id === id) ?? fallback;
            if (id == null || !item) {
                this.clear();
                return;
            }
            search.value = getLabel(item);
            hidden.value = item.Id;
        },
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

    // Default to today on a new NCR. en-CA gives YYYY-MM-DD in local time
    // (toISOString would be tomorrow's date after 8 pm in Ontario).
    if (!isEdit) form.elements.ncrQualityDate.value = new Date().toLocaleDateString("en-CA");

    // The pickers need the lookups before a saved NCR can be shown in them
    const [res, ncr] = await Promise.all([getLookups(), isEdit ? loadNcr(id) : null]);
    if (!res.ok) {
        showError("The supplier, product and user lists could not be loaded.");
        return;
    }

    const pickers = {
        ncrSupplierId: setupSearchablePicker({
            field: section.querySelector('[data-picker-name="ncrSupplierId"]'),
            items: res.data.suppliers,
            getLabel: (s) => s.supName,
            getSearchText: (s) => s.supName
        }),
        ncrProductId: setupSearchablePicker({
            field: section.querySelector('[data-picker-name="ncrProductId"]'),
            items: res.data.products,
            getLabel: (p) => `${p.prodSAPNumber} — ${p.prodDescription}`,
            getSearchText: (p) => `${p.prodSAPNumber} ${p.prodDescription}`
        }),
        ncrQualityUserId: setupSearchablePicker({
            field: section.querySelector('[data-picker-name="ncrQualityUserId"]'),
            items: res.data.users,
            getLabel: formatUserName,
            getSearchText: formatUserName
        })
    };

    if (ncr) {
        fillForm(form, ncr, pickers);
        if (breadcrumbElement) breadcrumbElement.textContent = `Edit NCR ${ncr.ncrNumber}`;
    }

    // Runs after fillForm so a saved WIP NCR starts with the supplier disabled
    const supplierPicker = pickers.ncrSupplierId;
    form.querySelector('[data-name="ncrProcessType"]').addEventListener("change", () => syncSupplier(form, supplierPicker));
    syncSupplier(form, supplierPicker);
}

// The NCR also carries the linked records, used to label pickers whose
// saved pick is no longer in the lookup lists
const PICKER_RECORDS = { ncrSupplierId: "supplier", ncrProductId: "product", ncrQualityUserId: "qualityUser" };

const SECTION_FIELDS = { quality: QUALITY_FIELDS };

/* Turns one section of the form into the object the server expects:
   keys are the column names, values have the column's type. */
function serializeSection(sectionKey) {
    const section = document.querySelector(`[data-section="${sectionKey}"]`);
    const data = {};
    if (!section) return data;

    for (const field of SECTION_FIELDS[sectionKey] ?? []) {
        // The server assigns the NCR number
        if (field.name === "ncrNumber") continue;

        if (field.type === "choice") {
            // Checkboxes, so read the value of the ticked one, not .checked
            const ticked = section.querySelector(`[data-name="${field.name}"] input[type="checkbox"]:checked`);
            if (!ticked) data[field.name] = null;
            else if (field.options === YES_NO) data[field.name] = ticked.value === "true";
            else data[field.name] = ticked.value;
        } else if (field.type === "select") {
            // A disabled picker (supplier on a WIP NCR) still sends null
            const picker = section.querySelector(`[data-picker-name="${field.name}"]`);
            const disabled = picker.querySelector('[role="combobox"]').disabled;
            const value = picker.querySelector(`input[name="${field.name}"]`).value;
            data[field.name] = disabled || value === "" ? null : Number(value);
        } else {
            const value = section.querySelector(`[name="${field.name}"]`).value.trim();
            if (field.type === "number") data[field.name] = value === "" ? null : Number(value);
            else if (field.type === "date") data[field.name] = value || null;
            else data[field.name] = value;
        }
    }
    return data;
}

function fillForm(form, ncr, pickers) {
    for (const field of QUALITY_FIELDS) {
        if (field.type === "choice") {
            const value = field.name === "ncrProcessType"
                ? ncr.ncrProcessType
                : String(Boolean(ncr[field.name]));

            form.querySelectorAll(`[data-name="${field.name}"] input[type="checkbox"]`)
                .forEach((el) => { el.checked = el.value === value; });
        } else if (field.type === "select") {
            pickers[field.name].setValue(ncr[field.name], ncr[PICKER_RECORDS[field.name]]);
        } else if (field.type === "date") {
            form.elements[field.name].value = ncr[field.name]?.slice(0, 10) ?? "";
        } else {
            form.elements[field.name].value = ncr[field.name] ?? "";
        }
    }
}

init();
