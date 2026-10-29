// Browser-side checks, run before anything is sent. They match the rules in
// server/lib/validation.js and qualityErrors() in server/routes/ncrs.js (the
// browser cannot load files from server/), and the server checks everything
// again anyway. Keep all three in step. Checks that need the database (Supplier
// does not exist, Product does not exist, must be a real, active user) are left
// to the server.

export const isRequired = (v) =>
    v !== null && v !== undefined && String(v).trim() !== "";

export const isPositiveInteger = (v) =>
    Number.isInteger(Number(v)) && Number(v) >= 1;

export const maxLength = (v, n) => String(v ?? "").length <= n;

// A real calendar date in YYYY-MM-DD form (so 2026-02-30 is refused)
function isDate(text) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
    const date = new Date(text);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

export function quantitiesAreValid(received, defective) {
    const r = Number(received), d = Number(defective);
    if (!Number.isInteger(r) || !Number.isInteger(d)) return false;
    if (r < 1 || d < 1) return false;
    return d <= r;
}

const PROCESS_TYPES = ["Supplier or Rec-Insp", "WIP (Production Order)"];

const REQUIRED_FIELDS = {
    // ncrSupplierId depends on ncrProcessType, so it is checked separately
    quality: [
        "ncrProcessType", "ncrProductId", "ncrPOProductionNo", "ncrSalesOrderNo",
        "ncrQuantityReceived", "ncrQuantityDefective", "ncrDefectDescription",
        "ncrItemMarked", "ncrQualityUserId", "ncrQualityDate"
    ]
};

const LABELS = {
    ncrProcessType: "Identify Process Applicable",
    ncrProductId: "Description of Item",
    ncrPOProductionNo: "PO or Prod. No.",
    ncrSalesOrderNo: "Sales Order No.",
    ncrQuantityReceived: "Quantity Received",
    ncrQuantityDefective: "Quantity Defective",
    ncrDefectDescription: "Description of Defect",
    ncrItemMarked: "Item marked Nonconforming",
    ncrQualityUserId: "Quality Representative",
    ncrQualityDate: "Date"
};

/* Returns { fieldName: message } for every problem, or {} when the
   section is fine. Same shape as the server's errors. */
export function validateSection(section, data) {
    const errors = {};
    for (const field of REQUIRED_FIELDS[section] ?? []) {
        if (!isRequired(data[field])) {
            errors[field] = `${LABELS[field] ?? field} is required`;
        }
    }
    if (section === "quality") {
        for (const field of ["ncrQuantityReceived", "ncrQuantityDefective"]) {
            if (!errors[field] && !isPositiveInteger(data[field])) {
                errors[field] = `${LABELS[field]} must be a whole number of at least 1`;
            }
        }
        if (!errors.ncrQuantityReceived && !errors.ncrQuantityDefective &&
            !quantitiesAreValid(data.ncrQuantityReceived, data.ncrQuantityDefective)) {
            errors.ncrQuantityDefective = "Quantity Defective cannot be more than Quantity Received";
        }
        // The rest match qualityErrors() in server/routes/ncrs.js
        for (const field of ["ncrPOProductionNo", "ncrSalesOrderNo"]) {
            if (!errors[field] && !maxLength(data[field], 30)) errors[field] = "Must be 30 characters or fewer";
        }
        for (const field of ["ncrItemMarked", "ncrEngineeringRequired"]) {
            if (!errors[field] && data[field] != null && typeof data[field] !== "boolean") errors[field] = "Must be true or false";
        }
        if (!errors.ncrProcessType && !PROCESS_TYPES.includes(data.ncrProcessType)) {
            errors.ncrProcessType = `Identify Process Applicable must be one of: ${PROCESS_TYPES.join(", ")}`;
        }
        if (data.ncrProcessType === "Supplier or Rec-Insp" && !isRequired(data.ncrSupplierId)) {
            errors.ncrSupplierId = "Supplier Name is required";
        } else if (data.ncrProcessType === "WIP (Production Order)" && data.ncrSupplierId != null) {
            errors.ncrSupplierId = "Supplier must be empty for WIP (Production Order)";
        }
        if (!errors.ncrQualityDate && !isDate(String(data.ncrQualityDate))) errors.ncrQualityDate = "Date must be like 2026-01-31";
    }
    return errors;
}
