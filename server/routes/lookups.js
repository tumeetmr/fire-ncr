import { fakeUsers } from "../data/users.js";

export default async function lookupRoutes(app) {
  app.get("/api/lookups", async () => {
    // TODO: read suppliers, products and users from the database in B4
    return {
      ok: true,
      data: {
        suppliers: [
          { Id: 3, supName: "Acme Steel" },
          { Id: 1, supName: "Northern Castings" },
        ],
        products: [
          { Id: 7, prodSAPNumber: "004512", prodDescription: "Vibrating screen side plate" },
          { Id: 8, prodSAPNumber: "007730", prodDescription: "Feeder hopper liner" },
        ],
        users: fakeUsers,
        processTypes: ["Supplier or Rec-Insp", "WIP (Production Order)"],
        statuses: ["Active", "Closed"],
        stages: ["Quality", "Engineering", "Operations", "Procurement", "Quality Close-out"],
        dispositions: ["Use As Is", "Repair", "Rework", "Scrap"],
      },
    };
  });
}
