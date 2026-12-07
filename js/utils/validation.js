// Browser-side checks, run before anything is sent. They match the rules in
// server/lib/validation.js and qualityErrors() in server/routes/ncrs.js (the
// browser cannot load files from server/), and the server checks everything
// again anyway. Keep all three in step. Checks that need the database (Supplier
// does not exist, Product does not exist, must be a real, active user) are left
// to the server.
import { PROCESS_TYPES } from "./workflow.js";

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

const PROCESS_TYPE_VALUES = Object.values(PROCESS_TYPES);

const REQUIRED_FIELDS = {
    // ncrSupplierId depends on ncrProcessType, so it is checked separately
    quality: [
        "ncrProcessType", "ncrProductId", "ncrPOProductionNo", "ncrSalesOrderNo",
        "ncrQuantityReceived", "ncrQuantityDefective", "ncrDefectDescription",
        "ncrItemMarked", "ncrQualityUserId", "ncrQualityDate"
    ],
    // engDispositionSteps and engUpdatedRev depend on other answers, so they are checked separately
    engineering: ["engEngineerUserId", "engDate", "engDisposition"],
    // Purchasing. Conditional: purCARNumber when a CAR was raised, purFollowUpType and purFollowUpDate
    // when a follow-up is needed, and on a supplier NCR purReturnRequested, then purRMANumber,
    // purCarrierName and purCarrierAccountNo when the supplier wants the items back.
    purchasing: [
        "purDecision", "purCARRaised", "purFollowUpRequired", "purManagerUserId", "purDate"
    ],
    // Quality close-out (P3-12): re-inspection, inspector and date are all required
    closeout: ["cloReinspectAcceptable", "cloInspectorUserId", "cloInspectDate"]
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
    engDate: "Date",
    purDecision: "Purchasing's Preliminary Decision",
    purCARRaised: "CAR raised",
    purCARNumber: "CAR No.",
    purFollowUpRequired: "Follow-up required",
    purFollowUpType: "Follow-up type",
    purFollowUpDate: "Follow-up date",
    purReturnRequested: "Supplier return",
    purRMANumber: "RMA No.",
    purCarrierName: "Carrier",
    purCarrierAccountNo: "Carrier account No.",
    purReplacementDate: "Replacement expected on",
    purManagerUserId: "Operations Manager",
    purDate: "Date",
    cloReinspectAcceptable: "Re-inspection result",
    cloInspectorUserId: "Inspector",
    cloInspectDate: "Inspection date"
};

// == Purchasing rules that need no database. js/utils/validation.js has the same code for the browser.
// Yes / No arrive as true / false from a form, or as 1 / 0 from the database.
export const isYes = (v) => v === true || Number(v) === 1;
const PURCHASING_LENGTHS = { purCARNumber: 30, purFollowUpType: 100, purRMANumber: 50, purCarrierName: 100, purCarrierAccountNo: 50 };
const PURCHASING_DATES = ["purFollowUpDate", "purReplacementDate", "purDate"];
// The Supplier return box. A WIP (Production Order) NCR has no supplier, so it leaves these empty.
export const SUPPLIER_RETURN_FIELDS = [
    "purReturnRequested", "purRMANumber", "purCarrierName", "purCarrierAccountNo", "purDisposeOnSite",
    "purReplacementDate", "purSapReturnDone", "purCreditExpected", "purBillSupplier"
];

function purchasingErrors(data, isWip, errors) {
    const requireWhen = (condition, fields, reason) => {
        if (!condition) return;
        for (const field of fields) {
            if (!errors[field] && !isRequired(data[field])) errors[field] = `${LABELS[field]} is required ${reason}`;
        }
    };
    requireWhen(isYes(data.purCARRaised), ["purCARNumber"], "when a CAR was raised");
    requireWhen(isYes(data.purFollowUpRequired), ["purFollowUpType", "purFollowUpDate"], "when a follow-up is needed");

    if (isWip) {
        for (const field of SUPPLIER_RETURN_FIELDS) {
            if (isRequired(data[field])) errors[field] = "Leave this empty: a WIP (Production Order) NCR has no supplier";
        }
    } else {
        requireWhen(true, ["purReturnRequested"], "for a supplier NCR");
        requireWhen(isYes(data.purReturnRequested), ["purRMANumber", "purCarrierName", "purCarrierAccountNo"], "when the items go back to the supplier");
        if (isYes(data.purReturnRequested) && isYes(data.purDisposeOnSite)) {
            errors.purDisposeOnSite = "Items going back to the supplier cannot be disposed of on site";
        }
    }

    for (const [field, max] of Object.entries(PURCHASING_LENGTHS)) {
        if (!errors[field] && !maxLength(data[field], max)) errors[field] = `Must be ${max} characters or fewer`;
    }
    for (const field of PURCHASING_DATES) {
        if (!errors[field] && isRequired(data[field]) && !isDate(String(data[field]))) errors[field] = "Date must be like 2026-01-31";
    }
}

/* Returns { fieldName: message } for every problem, or {} when the
   section is fine. Same shape as the server's errors.
   context.isWip: the NCR is a WIP (Production Order), used by the purchasing rules. */
export function validateSection(section, data, { isWip = false } = {}) {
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
        if (!errors.ncrProcessType && !PROCESS_TYPE_VALUES.includes(data.ncrProcessType)) {
            errors.ncrProcessType = `Identify Process Applicable must be one of: ${PROCESS_TYPE_VALUES.join(", ")}`;
        }
        if (data.ncrProcessType === PROCESS_TYPES.supplier && !isRequired(data.ncrSupplierId)) {
            errors.ncrSupplierId = "Supplier Name is required";
        } else if (data.ncrProcessType === PROCESS_TYPES.wip && data.ncrSupplierId != null) {
            errors.ncrSupplierId = "Supplier must be empty for WIP (Production Order)";
        }
        if (!errors.ncrQualityDate && !isDate(String(data.ncrQualityDate))) errors.ncrQualityDate = "Date must be like 2026-01-31";
    }
    if (section === "engineering") {
        // The same checks as engineeringErrors() in server/routes/ncrs.js
        if ((data.engDisposition === "Repair" || data.engDisposition === "Rework") && !isRequired(data.engDispositionSteps)) {
            errors.engDispositionSteps = "Disposition steps are required for Repair or Rework";
        }
        if (data.engDrawingUpdate === true && !isRequired(data.engUpdatedRev)) {
            errors.engUpdatedRev = "Updated Rev. is required when the drawing is updated";
        }
        for (const field of ["engOriginalRev", "engUpdatedRev"]) {
            if (!errors[field] && !maxLength(data[field], 20)) errors[field] = "Must be 20 characters or fewer";
        }
        if (!errors.engDate && !isDate(String(data.engDate))) errors.engDate = "Date must be like 2026-01-31";
        if (isRequired(data.engRevisionDate) && !isDate(String(data.engRevisionDate))) errors.engRevisionDate = "Date must be like 2026-01-31";
    }
    if (section === "purchasing") purchasingErrors(data, isWip, errors);
    if (section === "closeout" && !errors.cloInspectDate && !isDate(String(data.cloInspectDate))) {
        errors.cloInspectDate = "Date must be like 2026-01-31";
    }
    return errors;
}

// == Login and register (issue #438), the Users page and Set your password (P3-6). Same rules as
// == server/lib/validation.js; "email already registered" can only come from the server.
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v));

function nameAndEmailErrors(data, errors) {
    for (const [field, label] of [["usrFirstName", "First name"], ["usrLastName", "Last name"]]) {
        if (!isRequired(data[field])) errors[field] = `${label} is required`;
        else if (!maxLength(String(data[field]).trim(), 50)) errors[field] = `${label} must be 50 characters or fewer`;
    }
    if (!isRequired(data.usrEmail)) errors.usrEmail = "Email is required";
    else if (!isEmail(String(data.usrEmail).trim())) errors.usrEmail = "Enter an email like name@example.com";
    else if (!maxLength(String(data.usrEmail).trim(), 100)) errors.usrEmail = "Email must be 100 characters or fewer";
}

// The password, and confirmPassword when the form asks for it twice
function passwordErrors(data, errors, { confirm }) {
    const password = typeof data.password === "string" ? data.password : "";
    if (!password) errors.password = "Password is required";
    else if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
        errors.password = `Password must be ${PASSWORD_MIN} to ${PASSWORD_MAX} characters`;
    }
    if (confirm && !errors.password) {
        if (!data.confirmPassword) errors.confirmPassword = "Confirm your password";
        else if (data.confirmPassword !== password) errors.confirmPassword = "Passwords do not match";
    }
}

export function validateRegister(data) {
    const errors = {};
    nameAndEmailErrors(data, errors);
    passwordErrors(data, errors, { confirm: true });
    return errors;
}

export function validateLogin(data) {
    const errors = {};
    if (!isRequired(data.usrEmail)) errors.usrEmail = "Email is required";
    if (typeof data.password !== "string" || !data.password) errors.password = "Password is required";
    return errors;
}

// An Administrator adds a user. The groups come from tick boxes, so only the server checks their names.
export function validateNewUser(data) {
    const errors = {};
    nameAndEmailErrors(data, errors);
    passwordErrors(data, errors, { confirm: false });
    return errors;
}

// Set your password: typed twice
export function validateSetPassword(data) {
    const errors = {};
    passwordErrors(data, errors, { confirm: true });
    return errors;
}
