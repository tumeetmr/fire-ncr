
export const isRequired = (v) =>
    v !== null && v !== undefined && String(v).trim() !== "";

export const isPositiveInteger = (v) =>
    Number.isInteger(Number(v)) && Number(v) >= 0;

export const maxLength = (v, n) => String(v ?? "").length <= n;

export const isNcrNumber = (v) => /^20\d{2}-\d{3}$/.test(String(v));

export function quantitiesAreValid(received, defective) {
  const r = Number(received), d = Number(defective);
  if (!Number.isFinite(r) || !Number.isFinite(d)) return false;
  if (r < 0 || d < 0) return false;
  return d <= r;
}



export const REQUIRED_FIELDS = {
  quality: [
    "ncrNumber", "ncrIsoDocumentId", "ncrProcessType", "ncrProductId",
    "ncrPOProductionNo", "ncrSalesOrderNo", "ncrQuantityReceived",
    "ncrQuantityDefective", "ncrDefectDescription", "ncrItemMarked",
    "ncrEngineeringRequired", "ncrQualityUserId", "ncrQualityDate", "ncrStatus",
    "ncrCreatedAt", "ncrCreatedByUserId", "ncrUpdatedAt", "ncrUpdatedByUserId"
  ],
  engineering: [
    "engDisposition", "engDispositionSteps", "engEngineerUserId", "engDate"
  ]
};