import { ok } from "../lib/respond.js";
import { countByStatus, countActiveByStage, averageTurnaroundDays } from "../db/stats-repo.js";

export default async function statsRoutes(app) {
  app.get("/api/stats", async () => {
    const counts = await countByStatus();
    return ok({
      activeCount: counts.Active,
      closedCount: counts.Closed,
      cancelledCount: counts.Cancelled,
      byStage: await countActiveByStage(),
      averageTurnaroundDays: await averageTurnaroundDays(),
    });
  });
}
