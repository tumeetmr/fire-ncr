// Shared checks for the server. js/utils/validation.js repeats these (and the
// extra checks in qualityErrors() in server/routes/ncrs.js) for the browser,
// which cannot load files from server/. Keep all three in step.

export const isRequired = (v) =>
    v !== null && v !== undefined && String(v).trim() !== "";

export const isPositiveInteger = (v) =>
    Number.isInteger(Number(v)) && Number(v) >= 1;

export const maxLength = (v, n) => String(v ?? "").length <= n;

export const isNcrNumber = (v) => /^20\d{2}-\d{3}$/.test(String(v));

export function quantitiesAreValid(received, defective) {
  const r = Number(received), d = Number(defective);
  if (!Number.isInteger(r) || !Number.isInteger(d)) return false;
  if (r < 1 || d < 1) return false;
  return d <= r;
}



export const REQUIRED_FIELDS = {
  // Server fills in ncrNumber, ncrIsoDocumentId, ncrStatus and the created/updated
  // fields. ncrSupplierId depends on ncrProcessType, so it is checked separately.
  quality: [
    "ncrProcessType", "ncrProductId", "ncrPOProductionNo", "ncrSalesOrderNo",
    "ncrQuantityReceived", "ncrQuantityDefective", "ncrDefectDescription",
    "ncrItemMarked", "ncrQualityUserId", "ncrQualityDate"
  ],
  // Conditional: engDispositionSteps when engDisposition is Repair or Rework,
  // engUpdatedRev when the drawing update flag is true.
  engineering: [
    "engDisposition", "engEngineerUserId", "engDate"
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
  ncrQualityDate: "Date",
  engDisposition: "Disposition",
  engEngineerUserId: "Engineer",
  engDate: "Date"
};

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
  }
  return errors;
}
