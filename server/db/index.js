import Database from "better-sqlite3"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const here = path.dirname(fileURLToPath(import.meta.url)); // == Determines where to save DB file
// == Vercel can only write to /tmp, so the DB lives there (it resets on cold starts)
const dbFile = process.env.VERCEL
	? "/tmp/firencr.sqlite"
	: path.join(here, "firencr.sqlite"); // == Names the DB file

export const db = new Database(dbFile); // == Creates a new DB Object
db.pragma("foreign_keys = ON");

const schema = fs.readFileSync(path.join(here, "schema.sql"), "utf8"); // - Takes Schema and Builds DB File
db.exec(schema);

const ncrColumns = db.pragma("table_info(ncr)");
if (!ncrColumns.some((column) => column.name === "ncrReplacementId")) {
	db.exec("ALTER TABLE ncr ADD COLUMN ncrReplacementId INTEGER REFERENCES ncr(Id)");
}
