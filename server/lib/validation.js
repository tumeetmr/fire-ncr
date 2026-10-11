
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
