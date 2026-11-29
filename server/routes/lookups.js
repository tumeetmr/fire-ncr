import { ok } from "../lib/respond.js";
import { listSuppliers, listProducts, listUsers } from "../db/lookup-repo.js";
import { STAGES, STATUSES, PROCESS_TYPES, DISPOSITIONS } from "../lib/workflow.js";

export default async function lookupRoutes(app) {
  app.get("/api/lookups", async () => {
    return ok({
      suppliers: await listSuppliers(),
      products: await listProducts(),
      users: await listUsers(),
      processTypes: PROCESS_TYPES,
      statuses: STATUSES,
      stages: STAGES,
      dispositions: DISPOSITIONS,
    });
  });
}
