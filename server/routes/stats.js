export default async function statsRoutes(app) {
  app.get("/api/stats", async () => {
    // TODO: count real NCRs in the database in B4 (these match the 3 fake NCRs)
    return {
      ok: true,
      data: {
        total: 3,
        active: 2,
        closed: 1,
        openedThisMonth: 3,
        closedThisMonth: 1,
        byStage: {
          Quality: 0,
          Engineering: 2,
          Operations: 0,
          Procurement: 0,
          "Quality Close-out": 0,
        },
      },
    };
  });
}
