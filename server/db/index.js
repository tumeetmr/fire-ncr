import Database from "better-sqlite3"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"



const here = path.dirname(fileURLToPath(import.meta.url)); // == Determines where to save DB file
// == Names the DB file. Vercel only allows writing to /tmp, so the DB lives there when deployed
// == (/tmp is temporary: data resets on cold starts and redeploys)
// == DB_FILE overrides it (the tests use ":memory:" so they never touch the real file)
const dbFile = process.env.DB_FILE
	?? (process.env.VERCEL ? "/tmp/firencr.sqlite" : path.join(here, "firencr.sqlite"));

export const db = new Database(dbFile); // == Creates a new DB Object
db.pragma("foreign_keys = ON");

const schema = fs.readFileSync(path.join(here, "schema.sql"), "utf8"); // - Takes Schema and Builds DB File
db.exec(schema);

const ncrColumns = db.pragma("table_info(ncr)");
if (!ncrColumns.some((column) => column.name === "ncrReplacementId")) {
	db.exec("ALTER TABLE ncr ADD COLUMN ncrReplacementId INTEGER REFERENCES ncr(Id)");
}
