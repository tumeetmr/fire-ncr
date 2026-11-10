// Browser-side checks, run before anything is sent. They match the rules in
// server/lib/validation.js and qualityErrors() in server/routes/ncrs.js (the
// browser cannot load files from server/), and the server checks everything
// again anyway. Keep all three in step. Checks that need the database (Supplier
// does not exist, Product does not exist, must be a real, active user) are left
// to the server.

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

const PROCESS_TYPES = ["Supplier or Rec-Insp", "WIP (Production Order)"];


const REQUIRED_FIELDS = {
    quality: [
        "ncrProcessType", "ncrProductId", "ncrPOProductionNo", "ncrSalesOrderNo",
        "ncrQuantityReceived", "ncrQuantityDefective", "ncrDefectDescription",
        "ncrItemMarked", "ncrQualityUserId", "ncrQualityDate"
    ],

    // These fields must be completed before Engineering can be submitted.
    engineering: [
        "engDisposition",
        "engEngineerUserId",
        "engDate"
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

    // Engineering field labels used when displaying validation errors.
    engDisposition: "Engineering Disposition",
    engEngineerUserId: "Engineering Representative",
    engDate: "Engineering Date",
    engDispositionSteps: "Disposition Steps",
    engUpdatedRev: "Updated Revision",
    engOriginalRev: "Original Revision",
    engRevisionDate: "Revision Date"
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
        if (!errors.ncrProcessType && !PROCESS_TYPES.includes(data.ncrProcessType)) {
            errors.ncrProcessType = `Identify Process Applicable must be one of: ${PROCESS_TYPES.join(", ")}`;
        }
        if (data.ncrProcessType === "Supplier or Rec-Insp" && !isRequired(data.ncrSupplierId)) {
            errors.ncrSupplierId = "Supplier Name is required";
        } else if (data.ncrProcessType === "WIP (Production Order)" && data.ncrSupplierId != null) {
            errors.ncrSupplierId = "Supplier must be empty for WIP (Production Order)";
        }
        if (!errors.ncrQualityDate && !isDate(String(data.ncrQualityDate))) errors.ncrQualityDate = "Date must be like 2026-01-31";
    }


    if (section === "engineering") {
        // Only these four dispositions are accepted by the backend.
        const dispositions = ["Use As Is", "Repair", "Rework", "Scrap"];

        if (!errors.engDisposition && !dispositions.includes(data.engDisposition)) {
            errors.engDisposition = "Disposition must be Use As Is, Repair, Rework, or Scrap";
        }

        // Repair and Rework require instructions explaining the next steps.
        if (
            (data.engDisposition === "Repair" || data.engDisposition === "Rework") &&
            !isRequired(data.engDispositionSteps)
        ) {
            errors.engDispositionSteps = "Disposition steps are required for Repair or Rework";
        }

        // An updated revision is required when Drawing Update is Yes.
        if (data.engDrawingUpdate === true && !isRequired(data.engUpdatedRev)) {
            errors.engUpdatedRev = "Updated Revision is required when the drawing is updated";
        }

        // Revision fields must not exceed the backend's 20-character limit.
        for (const field of ["engOriginalRev", "engUpdatedRev"]) {
            if (!maxLength(data[field], 20)) {
                errors[field] = "Must be 20 characters or fewer";
            }
        }

        // Check that the Engineering date is a real calendar date.
        if (!errors.engDate && !isDate(String(data.engDate))) {
            errors.engDate = "Engineering Date must be a valid date";
        }

        // Validate the revision date only when one has been provided.
        if (isRequired(data.engRevisionDate) && !isDate(String(data.engRevisionDate))) {
            errors.engRevisionDate = "Revision Date must be a valid date";
        }
    }

    return errors;
}

// == Login and register (issue #438). Same rules as validateRegister/validateLogin in
// == server/lib/validation.js; "email already registered" can only come from the server.
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v));

export function validateRegister(data) {
    const errors = {};
    for (const [field, label] of [["usrFirstName", "First name"], ["usrLastName", "Last name"]]) {
        if (!isRequired(data[field])) errors[field] = `${label} is required`;
        else if (!maxLength(String(data[field]).trim(), 50)) errors[field] = `${label} must be 50 characters or fewer`;
    }
    if (!isRequired(data.usrEmail)) errors.usrEmail = "Email is required";
    else if (!isEmail(String(data.usrEmail).trim())) errors.usrEmail = "Enter an email like name@example.com";
    else if (!maxLength(String(data.usrEmail).trim(), 100)) errors.usrEmail = "Email must be 100 characters or fewer";

    const password = typeof data.password === "string" ? data.password : "";
    if (!password) errors.password = "Password is required";
    else if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
        errors.password = `Password must be ${PASSWORD_MIN} to ${PASSWORD_MAX} characters`;
    }
    if (!errors.password) {
      if (!data.confirmPassword) errors.confirmPassword = "Confirm your password";
      else if (data.confirmPassword !== password) errors.confirmPassword = "Passwords do not match";
    }
    return errors;
}

export function validateLogin(data) {
    const errors = {};
    if (!isRequired(data.usrEmail)) errors.usrEmail = "Email is required";
    if (typeof data.password !== "string" || !data.password) errors.password = "Password is required";
    return errors;
}
