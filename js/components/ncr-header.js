/* Fills the NCR header card (css/organisms/ncr-header-card.css) from an NCR the API returned. */
import { supplierLabel } from "../utils/formatters.js";

// The stage chip colour for each stage, spelled as the API sends ncrStage
const STAGE_CHIP = {
    "Quality": "chip--quality",
    "Engineering": "chip--engineering",
    "Operations": "chip--operations",
    "Procurement": "chip--procurement",
    "Quality Close-out": "chip--closed"
};

// Draft and Cancelled are labels on top of Active and Closed; the chip says them in words
const STATUS_CHIP = { Draft: "chip--amber", Active: "chip--blue", Closed: "chip--green", Cancelled: "chip--grey" };
const LABEL_STATUSES = ["Draft", "Cancelled"];

// The status chip (#ncr-status) and the stage chip (#ncr-stage)
export function renderHeaderChips(ncr) {
    const statusText = LABEL_STATUSES.includes(ncr.displayStatus) ? ncr.displayStatus : ncr.ncrStatus || "Unknown";
    const status = document.querySelector("#ncr-status");
    status.textContent = statusText;
    status.className = `chip ${STATUS_CHIP[statusText] ?? "chip--grey"}`;

    const stage = document.querySelector("#ncr-stage");
    stage.textContent = ncr.ncrStage || "";
    stage.className = `chip ${STAGE_CHIP[ncr.ncrStage] ?? "chip--grey"}`;
    stage.hidden = !ncr.ncrStage;
}

// The Supplier / PO / SKU line
export function renderHeaderMeta(ncr) {
    const meta = document.querySelector("#ncr-meta");
    const values = {
        supplier: supplierLabel(ncr),
        po: ncr.ncrPOProductionNo,
        sku: ncr.product?.prodSAPNumber
    };
    for (const [key, value] of Object.entries(values)) {
        meta.querySelector(`[data-meta="${key}"]`).textContent = value || "Not provided";
    }
    meta.hidden = false;
}
