// == Builds a test copy of the API on a fresh in-memory database filled with the seed data.
// == Each test file runs in its own process, so every file gets its own clean database.
import Fastify from "fastify";

export async function buildApp() {
    process.env.DB_FILE = ":memory:";
    await import("../db/seed.js");
    const { default: ncrRoutes } = await import("../routes/ncrs.js");

    const app = Fastify();
    app.register(ncrRoutes);
    await app.ready();
    return app;
}
