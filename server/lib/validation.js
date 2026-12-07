// Shared checks for the server. js/utils/validation.js repeats these (and the
// extra checks in qualityErrors() in server/routes/ncrs.js) for the browser,
// which cannot load files from server/. Keep all three in step.

import { GROUPS } from "./access.js";

export const isRequired = (v) =>
    v !== null && v !== undefined && String(v).trim() !== "";

export const isPositiveInteger = (v) =>
    Number.isInteger(Number(v)) && Number(v) >= 1;

export const maxLength = (v, n) => String(v ?? "").length <= n;

export const isNcrNumber = (v) => /^20\d{2}-\d{3}$/.test(String(v));

// A real calendar date in YYYY-MM-DD form (so 2026-02-30 is refused)
export function isDate(text) {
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
  ],
  // Purchasing. Conditional: purCARNumber when a CAR was raised, purFollowUpType and purFollowUpDate
  // when a follow-up is needed, and on a supplier NCR purReturnRequested, then purRMANumber,
  // purCarrierName and purCarrierAccountNo when the supplier wants the items back.
  purchasing: [
    "purDecision", "purCARRaised", "purFollowUpRequired", "purManagerUserId", "purDate"
  ],
  // Quality close-out (P3-12): re-inspection, inspector and date are all required
  closeout: ["cloReinspectAcceptable", "cloInspectorUserId", "cloInspectDate"]
};

// The name each field has in error messages
export const LABELS = {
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

// context.isWip: the NCR is a WIP (Production Order), used by the purchasing rules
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
  }
  if (section === "purchasing") purchasingErrors(data, isWip, errors);
  if (section === "closeout" && !errors.cloInspectDate && !isDate(String(data.cloInspectDate))) {
    errors.cloInspectDate = "Date must be like 2026-01-31";
  }
  return errors;
}

// == Login and register (issue #438), the Users page and Set your password (P3-6).
// == js/utils/validation.js has the same rules for the browser.
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v));
export const EMAIL_TAKEN = "That email is already registered";

// First name, last name and email. "Already registered" needs the database, so that check is in the route.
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

// groups: a list of names from GROUPS, each at most once. An empty list means read-only.
export function groupsError(groups) {
  if (!Array.isArray(groups)) return "Groups must be a list";
  if (groups.some((group) => !GROUPS.includes(group))) return `Each group must be one of: ${GROUPS.join(", ")}`;
  if (new Set(groups).size !== groups.length) return "A group is listed twice";
  return null;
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

// An Administrator adds a user: the same name and email rules, groups, and a temporary password typed once
export function validateNewUser(data) {
  const errors = {};
  nameAndEmailErrors(data, errors);
  const groups = groupsError(data.groups);
  if (groups) errors.groups = groups;
  passwordErrors(data, errors, { confirm: false });
  return errors;
}

// A temporary password from an Administrator (Reset password)
export function validateTemporaryPassword(data) {
  const errors = {};
  passwordErrors(data, errors, { confirm: false });
  return errors;
}

// Set your password: typed twice
export function validateSetPassword(data) {
  const errors = {};
  passwordErrors(data, errors, { confirm: true });
  return errors;
}
