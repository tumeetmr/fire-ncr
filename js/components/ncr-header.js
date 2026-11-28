/* Fills the pieces of the NCR header card (css/organisms/ncr-header-card.css)
   from an NCR the API returned. */

// The stage chip colour for each stage, spelled as the API sends ncrStage
const STAGE_CHIP = {
    "Quality": "chip--quality",
    "Engineering": "chip--engineering",
    "Operations": "chip--operations",
    "Procurement": "chip--procurement",
    "Quality Close-out": "chip--closed"
};

// Status chip + stage chip. The status chip is #ncr-status on every page.
export function renderHeaderChips(ncr) {
    const status = document.querySelector("#ncr-status");
    // A cancelled NCR is Closed with a cancel reason; the chip says so in words (displayStatus)
    const cancelled = ncr.displayStatus === "Cancelled";
    status.textContent = cancelled ? "Cancelled" : ncr.ncrStatus || "Unknown";
    status.className = "chip " + (cancelled ? "chip--grey" : ncr.ncrStatus === "Closed" ? "chip--green" : "chip--blue");

    const stage = document.querySelector("#ncr-stage");
    stage.textContent = ncr.ncrStage || "";
    stage.className = "chip " + (STAGE_CHIP[ncr.ncrStage] ?? "chip--grey");
    stage.hidden = !ncr.ncrStage;
}

// Supplier / PO / SKU line. A WIP NCR has no supplier.
export function renderHeaderMeta(ncr) {
    const meta = document.querySelector("#ncr-meta");
    const values = {
        supplier: ncr.supplier ? ncr.supplier.supName : "Not applicable (WIP)",
        po: ncr.ncrPOProductionNo,
        sku: ncr.product?.prodSAPNumber
    };

    for (const [key, value] of Object.entries(values)) {
        meta.querySelector(`[data-meta="${key}"]`).textContent = value || "Not provided";
    }
    meta.hidden = false;
}
