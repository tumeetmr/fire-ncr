export function formatDate(iso) {
    if (!iso) return "—";
    // A date-only string ("2026-09-21") is read as UTC midnight, which is the day before in Ontario,
    // so add a time to read it as local midnight instead
    const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00` : iso);
    if (isNaN(d)) return "—";
    return d.toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
}

// == Formates User name
export const formatUserName = (u) =>
  u ? `${u.usrFirstName} ${u.usrLastName}` : "—";


// == Defines NCR Stages
const STAGES = {
  quality: "Quality", engineering: "Engineering",
  operations: "Operations", procurement: "Procurement",
  closure: "Quality Close-out"
};

// == Exports a StageLebel to be used based on K given if avaliable
export const stageLabel = (k) => STAGES[k] ?? k;

// == Defines Processes
const PROCESS = {
  supplier: "Supplier or Rec-Insp",
  wip: "WIP (Production Order)"
};

// == Exports Process label same as Sateglabel gets Process if avaliable
export const processTypeLabel = (k) => PROCESS[k] ?? k;

// == Whole days between two ISO dates (end defaults to now)
export function daysBetween(startIso, endIso) {
    if (!startIso) return null;
    const start = new Date(startIso);
    const end = endIso ? new Date(endIso) : new Date();
    return Math.floor((end - start) / 86400000);   // ms in a day
}

// == Turns a day count into readable words ("1 day", not "1 days")
export function formatDuration(days) {
    if (days === null || days === undefined) return "—";
    if (days === 0) return "Today";
    if (days === 1) return "1 day";
    return `${days} days`;
}

// == Date and time, e.g. "Oct 13, 2026, 2:05 p.m."
export function formatDateTime(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d)) return "—";
    return d.toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" });
}
