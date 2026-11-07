// Shared checks for the server. js/utils/validation.js repeats these (and the
// extra checks in qualityErrors() in server/routes/ncrs.js) for the browser,
// which cannot load files from server/. Keep all three in step.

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
  engDate: "Date"
};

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
  }
  return errors;
}

// == Login and register (issue #438). js/utils/validation.js has the same rules for the browser.
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v));

// Needs the database for "already registered", so that check is in the route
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
