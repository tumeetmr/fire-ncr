import { ok } from "../lib/respond.js";
import { listSuppliers, listProducts, listUsers } from "../db/lookup-repo.js";

export default async function lookupRoutes(app) {
  app.get("/api/lookups", async () => {
    return ok({
      suppliers: await listSuppliers(),
      products: await listProducts(),
      users: await listUsers(),
      processTypes: ["Supplier or Rec-Insp", "WIP (Production Order)"],
      statuses: ["Active", "Closed"],
      stages: ["Quality", "Engineering", "Operations", "Procurement", "Quality Close-out"],
      dispositions: ["Use As Is", "Repair", "Rework", "Scrap"],
    });
  });
}
