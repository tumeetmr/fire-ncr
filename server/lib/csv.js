// Builds a .csv file that Excel opens cleanly (#442 B22, used by GET /api/ncrs/export).
//
// - Starts with a byte order mark (BOM) so Excel reads the file as UTF-8 and accents show properly.
// - Every cell is in double quotes, and a " inside a cell is doubled ("") so commas and line breaks stay in the cell.
// - A cell that starts with = + - @ (or a tab / carriage return) could run as a formula in Excel
//   ("CSV injection"), so it gets a ' in front and Excel shows it as plain text.
// - Rows end with \r\n, the line ending Excel expects.

const BOM = "﻿";
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value) {
  let text = value == null ? "" : String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

// header: ["NCR no.", ...]; rows: arrays of cell values in the same order
export function toCsv(header, rows) {
  return BOM + [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

// "2026-01-31 14:05" in Ontario time, a form Excel reads as a date and time ("" for no value)
export function csvDateTime(iso) {
  if (!iso) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(iso)).map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

// Today's date in Ontario as YYYY-MM-DD, for the file name
export function todayInOntario(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(now);
}
