// The email log (P3-7): the last emails the app sent, sent or failed, for the Users page Email log tab.
// Administrators only (ROLE_RULES in server/lib/access.js). Shape: docs/api-contract.md -> GET /api/email-log.

import { ok } from "../lib/respond.js";
import { listEmailLog } from "../db/email-log-repo.js";

export default async function emailLogRoutes(app) {
  app.get("/api/email-log", async () => ok(await listEmailLog()));
}
