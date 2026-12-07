// The fields of the NCR form, in the paper form's order. The order here is the
// screen order, the Tab order and the order errors are listed in.
// Each field is built by buildField() in js/components/form-fields.js.
import { PROCESS_TYPES, PURCHASING_DECISIONS } from "./workflow.js";

export const YES_NO = [{ value: "true", label: "Yes" }, { value: "false", label: "No" }];

const NOT_FOR_WIP = "Not applicable to production orders. WIP parts are made in-house.";

export const QUALITY_FIELDS = [
    { name: "ncrNumber", label: "NCR No.", readonly: true, placeholder: `${new Date().getFullYear()}-### (assigned when saved)`, help: "Given by the system when the NCR is first saved. It cannot be changed." },
    {
        name: "ncrProcessType", label: "Identify Process Applicable", type: "choice", required: true,
        options: Object.values(PROCESS_TYPES).map((value) => ({ value, label: value })),
        help: "Supplier or Rec-Insp for bought-in parts. WIP for parts made in-house."
    },
    { name: "ncrSupplierId", label: "Supplier Name", type: "select", required: true, placeholder: "Select a supplier", help: NOT_FOR_WIP },
    { name: "ncrPOProductionNo", label: "PO or Prod. No.", required: true, placeholder: "e.g. PO-44821", help: "The purchase order for bought-in parts, or the production order for WIP." },
    { name: "ncrSalesOrderNo", label: "Sales Order No.", required: true, placeholder: "e.g. SO-10233", help: "The customer sales order the parts are for." },
    { name: "ncrProductId", label: "Description of Item (including SAP No.)", type: "select", required: true, placeholder: "Search by SAP No. or description", help: "Type the SAP No. or part of the description, then pick the item." },
    { name: "ncrQuantityReceived", label: "Quantity Received", type: "number", required: true, placeholder: "e.g. 40", help: "How many items were received or made in this lot." },
    { name: "ncrQuantityDefective", label: "Quantity Defective", type: "number", required: true, placeholder: "e.g. 4", help: "How many of them are defective. It cannot be more than the quantity received." },
    { name: "ncrDefectDescription", label: "Description of Defect", type: "textarea", required: true, placeholder: "e.g. Holes drilled 3 mm off centre on four plates.", help: "What is wrong, where it was found, and how many are affected." },
    { name: "ncrItemMarked", label: "Item marked Nonconforming", type: "choice", required: true, options: YES_NO, help: "Yes once the items are tagged nonconforming and set apart from good stock." },
    { name: "ncrEngineeringRequired", label: "Engineering required", type: "choice", options: YES_NO, value: "true", help: "No sends the NCR straight to Purchasing, skipping Engineering." },
    { name: "ncrQualityUserId", label: "Quality Representative's Name", type: "select", required: true, placeholder: "Select a person", help: "The Quality representative who found and is reporting the defect." },
    { name: "ncrQualityDate", label: "Date", type: "date", required: true, help: "The day the defect was found. Today is filled in for you." }
];

// The server's copy is DISPOSITIONS in server/lib/workflow.js: keep the two lists in step
export const DISPOSITIONS = ["Use As Is", "Repair", "Rework", "Scrap"];

// Engineering is two boxes: who is filling it in, then what is decided and what the customer must be told
export const ENGINEERING_GROUPS = [
    { key: "engineer", legend: "Engineer information" },
    { key: "disposition", legend: "Customer information and disposition" }
];

export const ENGINEERING_FIELDS = [
    { name: "engEngineerUserId", label: "Engineer", type: "select", group: "engineer", required: true, placeholder: "Select an engineer", help: "The engineer who reviewed the NCR and made the decision." },
    { name: "engDate", label: "Engineering Date", type: "date", group: "engineer", required: true, help: "The day the engineering review was done. Today is filled in for you." },
    {
        name: "engDisposition", label: "Disposition", type: "choice", group: "disposition", required: true,
        options: DISPOSITIONS.map((value) => ({ value, label: value })),
        help: "What to do with the parts. Repair and Rework need the steps written below."
    },
    { name: "engDispositionSteps", label: "Disposition Steps", type: "textarea", group: "disposition", rows: 8, placeholder: "Describe the steps required for the disposition.", help: "The steps the shop must follow to repair or rework the parts." },
    { name: "engCustomerNotify", label: "Customer Notification", type: "choice", group: "disposition", options: YES_NO, help: "Yes if the customer must be told about this nonconformance." },
    { name: "engDrawingUpdate", label: "Drawing Update Required", type: "choice", group: "disposition", options: YES_NO, help: "Yes if the drawing must change. You will be asked for the revisions." },
    { name: "engOriginalRev", label: "Original Revision", group: "disposition", placeholder: "Enter original revision", help: "The drawing revision the parts were made to, e.g. Rev B." },
    { name: "engUpdatedRev", label: "Updated Revision", group: "disposition", placeholder: "Enter updated revision", help: "The new drawing revision after the update, e.g. Rev C." },
    { name: "engRevisionDate", label: "Revision Date", type: "date", group: "disposition", help: "The day the updated drawing was released." }
];

// Purchasing (section 3 of the paper form) is three boxes. "Supplier return" is only used on a
// Supplier or Rec-Insp NCR (a WIP NCR has no supplier); "Sign-off" is the Operations Manager's.
// What is required, and when, is in js/utils/validation.js (REQUIRED_FIELDS.purchasing and its rules).
export const PURCHASING_GROUPS = [
    { key: "decision", legend: "Purchasing decision" },
    { key: "return", legend: "Supplier return", supplierOnly: true },
    { key: "signoff", legend: "Sign-off" }
];

export const PURCHASING_FIELDS = [
    {
        name: "purDecision", label: "Purchasing's Preliminary Decision", type: "choice", group: "decision", required: true,
        options: PURCHASING_DECISIONS.map((value) => ({ value, label: value })),
        help: "Purchasing's first decision on the nonconforming parts."
    },
    { name: "purCARRaised", label: "Was a CAR raised?", type: "choice", group: "decision", required: true, options: YES_NO, help: "Yes if a Corrective Action Request was sent to the supplier." },
    { name: "purCARNumber", label: "CAR No.", group: "decision", placeholder: "e.g. CAR-0142", help: "The CAR number, needed when a CAR was raised." },
    { name: "purFollowUpRequired", label: "Follow-up required?", type: "choice", group: "decision", required: true, options: YES_NO, help: "Yes if Purchasing must check back with the supplier later." },
    { name: "purFollowUpType", label: "Follow-up type", group: "decision", placeholder: "e.g. Supplier audit", help: "What the follow-up is, e.g. a supplier audit or a call." },
    { name: "purFollowUpDate", label: "Follow-up expected on", type: "date", group: "decision", help: "When the follow-up is due." },

    { name: "purReturnRequested", label: "Does the supplier want the items returned?", type: "choice", group: "return", required: true, options: YES_NO, help: "Yes if the supplier wants the defective items sent back." },
    { name: "purRMANumber", label: "RMA No.", group: "return", placeholder: "e.g. RMA-5521", help: "The supplier's Return Material Authorization number." },
    { name: "purCarrierName", label: "Carrier", group: "return", placeholder: "e.g. Purolator", help: "The shipping company taking the items back." },
    { name: "purCarrierAccountNo", label: "Carrier account No.", group: "return", placeholder: "e.g. 448120", help: "The account the return shipping is charged to." },
    { name: "purDisposeOnSite", label: "Dispose of on site?", type: "choice", group: "return", options: YES_NO, help: "Yes if the supplier says to scrap the items here instead." },
    { name: "purReplacementDate", label: "Replacement expected on", type: "date", group: "return", help: "When the supplier will send the replacement parts." },
    { name: "purSapReturnDone", label: "Supplier return completed in SAP?", type: "choice", group: "return", options: YES_NO, help: "Yes once the return is entered in SAP." },
    { name: "purCreditExpected", label: "Expecting a credit from the supplier?", type: "choice", group: "return", options: YES_NO, help: "Yes if the supplier will credit us for the defective items." },
    { name: "purBillSupplier", label: "Billing the supplier for rework costs?", type: "choice", group: "return", options: YES_NO, help: "Yes if the supplier is charged for our rework costs." },

    { name: "purManagerUserId", label: "Operations Manager", type: "select", group: "signoff", required: true, placeholder: "Select a person", help: "The Operations Manager signing off Purchasing's part of this NCR." },
    { name: "purDate", label: "Date", type: "date", group: "signoff", required: true, help: "The day the Operations Manager signed off." }
];

// Quality close-out (P3-12): one box. Quality re-inspects the parts, signs and closes the NCR.
// What is required is in js/utils/validation.js (REQUIRED_FIELDS.closeout).
export const CLOSEOUT_GROUPS = [
    { key: "reinspection", legend: "Re-inspection and close" }
];

export const CLOSEOUT_FIELDS = [
    {
        name: "cloReinspectAcceptable", label: "Re-inspected acceptable?", type: "choice", group: "reinspection", required: true, options: YES_NO,
        help: "No closes this NCR and opens a new one for Quality."
    },
    { name: "cloInspectorUserId", label: "Inspector's Name", type: "select", group: "reinspection", required: true, placeholder: "Select a person", help: "The Quality inspector who re-inspected the parts." },
    { name: "cloInspectDate", label: "Inspection date", type: "date", group: "reinspection", required: true, help: "The day the parts were re-inspected. Today is filled in for you." }
];

export const SECTION_FIELDS = { quality: QUALITY_FIELDS, engineering: ENGINEERING_FIELDS, purchasing: PURCHASING_FIELDS, closeout: CLOSEOUT_FIELDS };

// The linked record each picker's saved Id belongs to on the NCR, used to label a
// saved pick that is no longer in the lookup lists
export const PICKER_RECORDS = {
    ncrSupplierId: "supplier",
    ncrProductId: "product",
    ncrQualityUserId: "qualityUser",
    engEngineerUserId: "engineerUser",
    purManagerUserId: "managerUser",
    cloInspectorUserId: "inspectorUser"
};
