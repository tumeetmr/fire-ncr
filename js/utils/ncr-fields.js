// The fields of the NCR form, in the paper form's order. The order here is the
// screen order, the Tab order and the order errors are listed in.
// Each field is built by buildField() in js/components/form-fields.js.
import { PROCESS_TYPES, PURCHASING_DECISIONS } from "./workflow.js";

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

export const DISPOSITIONS = ["Use As Is", "Repair", "Rework", "Scrap"];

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
        options: DISPOSITIONS.map((value) => ({ value, label: value }))
    },
    { name: "engDispositionSteps", label: "Disposition Steps", type: "textarea", group: "disposition", rows: 8, placeholder: "Describe the steps required for the disposition." },
    { name: "engCustomerNotify", label: "Customer Notification", type: "choice", group: "disposition", options: YES_NO },
    { name: "engDrawingUpdate", label: "Drawing Update Required", type: "choice", group: "disposition", options: YES_NO },
    { name: "engOriginalRev", label: "Original Revision", group: "disposition", placeholder: "Enter original revision" },
    { name: "engUpdatedRev", label: "Updated Revision", group: "disposition", placeholder: "Enter updated revision" },
    { name: "engRevisionDate", label: "Revision Date", type: "date", group: "disposition" }
];

// Purchasing (section 3 of the paper form) is three boxes. "Supplier return" is only used on a
// Supplier or Rec-Insp NCR (a WIP NCR has no supplier); "Sign-off and close" closes the NCR.
// What is required, and when, is in js/utils/validation.js (REQUIRED_FIELDS.purchasing and its rules).
export const PURCHASING_GROUPS = [
    { key: "decision", legend: "Purchasing decision" },
    { key: "return", legend: "Supplier return", supplierOnly: true },
    { key: "close", legend: "Sign-off and close" }
];

export const PURCHASING_FIELDS = [
    {
        name: "purDecision", label: "Purchasing's Preliminary Decision", type: "choice", group: "decision", required: true,
        options: PURCHASING_DECISIONS.map((value) => ({ value, label: value }))
    },
    { name: "purCARRaised", label: "Was a CAR raised?", type: "choice", group: "decision", required: true, options: YES_NO },
    { name: "purCARNumber", label: "CAR No.", group: "decision", placeholder: "e.g. CAR-0142" },
    { name: "purFollowUpRequired", label: "Follow-up required?", type: "choice", group: "decision", required: true, options: YES_NO },
    { name: "purFollowUpType", label: "Follow-up type", group: "decision", placeholder: "e.g. Supplier audit" },
    { name: "purFollowUpDate", label: "Follow-up expected on", type: "date", group: "decision" },

    { name: "purReturnRequested", label: "Does the supplier want the items returned?", type: "choice", group: "return", required: true, options: YES_NO },
    { name: "purRMANumber", label: "RMA No.", group: "return", placeholder: "e.g. RMA-5521" },
    { name: "purCarrierName", label: "Carrier", group: "return", placeholder: "e.g. Purolator" },
    { name: "purCarrierAccountNo", label: "Carrier account No.", group: "return", placeholder: "e.g. 448120" },
    { name: "purDisposeOnSite", label: "Dispose of on site?", type: "choice", group: "return", options: YES_NO },
    { name: "purReplacementDate", label: "Replacement expected on", type: "date", group: "return" },
    { name: "purSapReturnDone", label: "Supplier return completed in SAP?", type: "choice", group: "return", options: YES_NO },
    { name: "purCreditExpected", label: "Expecting a credit from the supplier?", type: "choice", group: "return", options: YES_NO },
    { name: "purBillSupplier", label: "Billing the supplier for rework costs?", type: "choice", group: "return", options: YES_NO },

    { name: "purManagerUserId", label: "Operations Manager", type: "select", group: "close", required: true, placeholder: "Select a person" },
    { name: "purDate", label: "Date", type: "date", group: "close", required: true },
    {
        name: "purReinspectAcceptable", label: "Re-inspected acceptable?", type: "choice", group: "close", required: true, options: YES_NO,
        help: "No closes this NCR and opens a new one for Quality."
    },
    { name: "purInspectorUserId", label: "Inspector's Name", type: "select", group: "close", required: true, placeholder: "Select a person" },
    { name: "purInspectDate", label: "Inspection date", type: "date", group: "close", required: true }
];

export const SECTION_FIELDS = { quality: QUALITY_FIELDS, engineering: ENGINEERING_FIELDS, purchasing: PURCHASING_FIELDS };

// The linked record each picker's saved Id belongs to on the NCR, used to label a
// saved pick that is no longer in the lookup lists
export const PICKER_RECORDS = {
    ncrSupplierId: "supplier",
    ncrProductId: "product",
    ncrQualityUserId: "qualityUser",
    engEngineerUserId: "engineerUser",
    purManagerUserId: "managerUser",
    purInspectorUserId: "inspectorUser"
};
