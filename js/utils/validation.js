// Browser-side checks, run before anything is sent. They match the rules in
// server/lib/validation.js (the browser cannot load files from server/), and
// the server checks everything again anyway.

export const isRequired = (v) =>
    v !== null && v !== undefined && String(v).trim() !== "";

export const isPositiveInteger = (v) =>
    Number.isInteger(Number(v)) && Number(v) >= 1;

export function quantitiesAreValid(received, defective) {
    const r = Number(received), d = Number(defective);
    if (!Number.isInteger(r) || !Number.isInteger(d)) return false;
    if (r < 1 || d < 1) return false;
    return d <= r;
}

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
        if (data.ncrProcessType === "Supplier or Rec-Insp" && !isRequired(data.ncrSupplierId)) {
            errors.ncrSupplierId = "Supplier Name is required";
        }
        for (const field of ["ncrQuantityReceived", "ncrQuantityDefective"]) {
            if (!errors[field] && !isPositiveInteger(data[field])) {
                errors[field] = `${LABELS[field]} must be a whole number of at least 1`;
            }
        }
        if (!errors.ncrQuantityReceived && !errors.ncrQuantityDefective &&
            !quantitiesAreValid(data.ncrQuantityReceived, data.ncrQuantityDefective)) {
            errors.ncrQuantityDefective = "Quantity Defective cannot be more than Quantity Received";
        }
    }
    return errors;
}
