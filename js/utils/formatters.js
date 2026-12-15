// Turn API values into the words shown on screen. Missing values become "—".
const MS_PER_DAY = 86_400_000;

export function formatDate(iso) {
    if (!iso) return "—";
    // A date-only string ("2026-09-21") is read as UTC midnight, which is the day before in Ontario,
    // so add a time to read it as local midnight instead
    const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00` : iso);
    if (isNaN(d)) return "—";
    return d.toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
}

// "Oct 13, 2026, 2:05 p.m."
export function formatDateTime(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d)) return "—";
    return d.toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" });
}

export const formatUserName = (user) => (user ? `${user.usrFirstName} ${user.usrLastName}` : "—");

// Whole days between two ISO dates (end defaults to now)
export function daysBetween(startIso, endIso) {
    if (!startIso) return null;
    const end = endIso ? new Date(endIso) : new Date();
    return Math.floor((end - new Date(startIso)) / MS_PER_DAY);
}

// "Today", "1 day", "12 days"
export function formatDuration(days) {
    if (days === null || days === undefined) return "—";
    if (days === 0) return "Today";
    return days === 1 ? "1 day" : `${days} days`;
}

// A 1 / 0 (or true / false) flag as Yes or No; null stays null
export function yesNo(value) {
    if (value === null || value === undefined) return null;
    return Number(value) === 1 ? "Yes" : "No";
}

// "100245 — Conveyor drive shaft", or null with no product
export const productLabel = (product) => (product ? `${product.prodSAPNumber} — ${product.prodDescription}` : null);

// A WIP NCR has no supplier
export const supplierLabel = (ncr) => ncr.supplier?.supName ?? "Not applicable (WIP)";

// "2026-012" -> "NCR 2026-012" (a draft without a number shows its Id)
export const ncrLabel = (ncr) => `NCR ${ncr.ncrNumber ?? ncr.Id}`;

// What an attachment is called: the file's name, or the site a video link goes to ("youtube.com")
export function attachmentName(attachment) {
    if (attachment.attType !== "Video Link") return attachment.attFileName || `Attachment ${attachment.Id}`;
    try {
        return new URL(attachment.attLocation).hostname.replace(/^www\./, "");
    } catch {
        return attachment.attLocation;
    }
}

// "YYYY-MM-DD" in local time, as date inputs expect
export function isoDay(date = new Date()) {
    return date.toLocaleDateString("en-CA");
}
