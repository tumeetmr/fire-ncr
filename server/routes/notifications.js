// Notification routes (the bell). Shapes follow docs/api-contract.md -> GET /api/notifications.
// Who may call them is set in server/lib/access.js (ROLE_RULES).

import { ok, fail } from "../lib/respond.js";
import { listNotifications, markNotificationRead } from "../db/notification-repo.js";

const GROUPS = ["Quality", "Engineering", "Operations", "Procurement", "Administrator"];

export default async function notificationRoutes(app) {
  app.get("/api/notifications", async (request, reply) => {
    const { group, unread } = request.query;

    const errors = {};
    if (!group) errors.group = "group is required";
    else if (!GROUPS.includes(group)) errors.group = `group must be one of: ${GROUPS.join(", ")}`;
    if (unread != null && unread !== "true" && unread !== "false") errors.unread = "unread must be true or false";
    if (Object.keys(errors).length) return reply.code(400).send(fail(errors));

    return ok(await listNotifications({ group, unread: unread === "true" }));
  });

  app.patch("/api/notifications/:id/read", async (request, reply) => {
    const { id } = request.params;
    // Postgres refuses a non-number (or one too big for INTEGER), so that is "not found" too
    const numericId = Number(id);
    const notice = Number.isInteger(numericId) && Math.abs(numericId) <= 2147483647
      ? await markNotificationRead(numericId)
      : null;
    if (!notice) return reply.code(404).send(fail({ _form: `Notification ${id} was not found` }));
    return ok(notice);
  });
}
