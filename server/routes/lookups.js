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
        users: [
          {
            Id: 5,
            usrFirstName: "Priya",
            usrLastName: "Shah",
            usrEmail: "priya.shah@crossfire.example",
            groups: ["Engineering"],
          },
          {
            Id: 2,
            usrFirstName: "Sam",
            usrLastName: "Lee",
            usrEmail: "sam.lee@crossfire.example",
            groups: ["Quality", "Administrator"],
          },
        ],
        processTypes: ["Supplier or Rec-Insp", "WIP (Production Order)"],
        statuses: ["Active", "Closed"],
        stages: ["Quality", "Engineering", "Operations", "Procurement", "Quality Close-out"],
        dispositions: ["Use As Is", "Repair", "Rework", "Scrap"],
      },
    };
  });
}
