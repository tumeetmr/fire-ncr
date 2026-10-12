import { getLookups } from "../services/ncr-service.js";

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
    { name: "ncrProductId", label: "Description of Item (including SAP No.)", type: "select", required: true, placeholder: "Select an item" },
    { name: "ncrQuantityReceived", label: "Quantity Received", type: "number", required: true, placeholder: "40" },
    { name: "ncrQuantityDefective", label: "Quantity Defective", type: "number", required: true, placeholder: "4", help: "Not more than the quantity received" },
    { name: "ncrDefectDescription", label: "Description of Defect", type: "textarea", required: true, placeholder: "Holes drilled 3 mm off centre on four plates." },
    { name: "ncrItemMarked", label: "Item marked Nonconforming", type: "choice", required: true, options: YES_NO },
    { name: "ncrEngineeringRequired", label: "Engineering required", type: "choice", required: true, options: YES_NO, value: "true" }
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
    } else if (type === "select") {
        input = document.createElement("select");
        input.append(new Option(placeholder, ""));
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
    if (type !== "select") input.placeholder = placeholder;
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

function fillSelect(select, items, toLabel) {
    for (const item of items) select.append(new Option(toLabel(item), item.Id));
}

function syncSupplier(form) {
    const supplier = form.elements.ncrSupplierId;
    const field = supplier.closest(".form-field");
    const isWip = form.querySelector('[name="ncrProcessType"][value="WIP (Production Order)"]').checked;

    supplier.disabled = isWip;
    supplier.required = !isWip;
    if (isWip) supplier.value = "";
    field.classList.toggle("is-required", !isWip);
    field.classList.toggle("is-readonly", isWip);
}

async function init() {
    const form = document.getElementById("ncr-form");
    const section = form?.querySelector('[data-section="quality"] .field-grid');
    if (!section) return;

    section.append(...QUALITY_FIELDS.map((f) => f.type === "choice" ? buildChoicePair(f) : buildField(f)));

    form.querySelector('[data-name="ncrProcessType"]').addEventListener("change", () => syncSupplier(form));

    const res = await getLookups();
    if (res.ok) {
        fillSelect(form.elements.ncrSupplierId, res.data.suppliers, (s) => s.supName);
        fillSelect(form.elements.ncrProductId, res.data.products, (p) => `${p.prodSAPNumber} — ${p.prodDescription}`);
    }
}

init();
