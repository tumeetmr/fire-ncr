// The fields of the NCR form, in the paper form's order. The order here is the
// screen order, the Tab order and the order errors are listed in.
// Each field is built by buildField() in js/components/form-fields.js.
import { PROCESS_TYPES } from "./workflow.js";

export const YES_NO = [{ value: "true", label: "Yes" }, { value: "false", label: "No" }];

const NOT_FOR_WIP = "Not applicable to production orders. WIP parts are made in-house.";

export const QUALITY_FIELDS = [
    { name: "ncrNumber", label: "NCR No.", readonly: true, placeholder: `${new Date().getFullYear()}-### (assigned when saved)` },
    {
        name: "ncrProcessType", label: "Identify Process Applicable", type: "choice", required: true,
        options: Object.values(PROCESS_TYPES).map((value) => ({ value, label: value }))
    },
    { name: "ncrSupplierId", label: "Supplier Name", type: "select", required: true, placeholder: "Select a supplier", help: NOT_FOR_WIP },
    { name: "ncrPOProductionNo", label: "PO or Prod. No.", required: true, placeholder: "e.g. PO-44821" },
    { name: "ncrSalesOrderNo", label: "Sales Order No.", required: true, placeholder: "e.g. SO-10233" },
    { name: "ncrProductId", label: "Description of Item (including SAP No.)", type: "select", required: true, placeholder: "Search by SAP No. or description" },
    { name: "ncrQuantityReceived", label: "Quantity Received", type: "number", required: true, placeholder: "e.g. 40" },
    { name: "ncrQuantityDefective", label: "Quantity Defective", type: "number", required: true, placeholder: "e.g. 4" },
    { name: "ncrDefectDescription", label: "Description of Defect", type: "textarea", required: true, placeholder: "e.g. Holes drilled 3 mm off centre on four plates." },
    { name: "ncrItemMarked", label: "Item marked Nonconforming", type: "choice", required: true, options: YES_NO },
    { name: "ncrEngineeringRequired", label: "Engineering required", type: "choice", options: YES_NO, value: "true" },
    { name: "ncrQualityUserId", label: "Quality Representative's Name", type: "select", required: true, placeholder: "Select a person" },
    { name: "ncrQualityDate", label: "Date", type: "date", required: true }
];

// Engineering is two boxes: who is filling it in, then what is decided and what the customer must be told
export const ENGINEERING_GROUPS = [
    { key: "engineer", legend: "Engineer information" },
    { key: "disposition", legend: "Customer information and disposition" }
];

export const ENGINEERING_FIELDS = [
    { name: "engEngineerUserId", label: "Engineer", type: "select", group: "engineer", required: true, placeholder: "Select an engineer" },
    { name: "engDate", label: "Engineering Date", type: "date", group: "engineer", required: true },
    {
        name: "engDisposition", label: "Disposition", type: "choice", group: "disposition", required: true,
        options: ["Use As Is", "Repair", "Rework", "Scrap"].map((value) => ({ value, label: value }))
    },
    { name: "engDispositionSteps", label: "Disposition Steps", type: "textarea", group: "disposition", rows: 8, placeholder: "Describe the steps required for the disposition." },
    { name: "engCustomerNotify", label: "Customer Notification", type: "choice", group: "disposition", options: YES_NO },
    { name: "engDrawingUpdate", label: "Drawing Update Required", type: "choice", group: "disposition", options: YES_NO },
    { name: "engOriginalRev", label: "Original Revision", group: "disposition", placeholder: "Enter original revision" },
    { name: "engUpdatedRev", label: "Updated Revision", group: "disposition", placeholder: "Enter updated revision" },
    { name: "engRevisionDate", label: "Revision Date", type: "date", group: "disposition" }
];

export const SECTION_FIELDS = { quality: QUALITY_FIELDS, engineering: ENGINEERING_FIELDS };

// The linked record each picker's saved Id belongs to on the NCR, used to label a
// saved pick that is no longer in the lookup lists
export const PICKER_RECORDS = {
    ncrSupplierId: "supplier",
    ncrProductId: "product",
    ncrQualityUserId: "qualityUser",
    engEngineerUserId: "engineerUser"
};
