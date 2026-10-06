import Fastify from "fastify";
import "./db/index.js"
import fastifyStatic from "@fastify/static";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ncrRoutes from "./routes/ncrs.js";
import lookupRoutes from "./routes/lookups.js";
import statsRoutes from "./routes/stats.js";
import { ok, fail } from "./lib/respond.js";

// On Vercel the database starts empty on every cold start, so fill it with the sample data
// (seed.js seeds on import and skips if NCRs already exist)
if (process.env.VERCEL) {
  await import("./db/seed.js");
}

// The website files live in public/ (one level up from server/).
// On Vercel, public/ is served by the CDN; locally, this plugin serves it.
const here = path.dirname(fileURLToPath(import.meta.url));
const publicRoot = path.join(here, "..", "public");

const app = Fastify({ logger: true });

app.register(fastifyStatic, { root: publicRoot });

app.get("/api/health", async () => {
  return ok(null);
});

// Catch-all: any crash answers with JSON instead of an HTML error page.
// The real error goes to our terminal; the browser only gets a short message
// (never send the raw error — it can leak file paths).
app.setErrorHandler((error, request, reply) => {
  request.log.error(error);
  reply.status(500).send(fail({ server: "Something went wrong" }));
});

app.register(ncrRoutes);
app.register(lookupRoutes);
app.register(statsRoutes);

app.listen({ port: 3000 }, (err, address) => {
  if (err) { console.error(err); process.exit(1); }
  console.log(`Server running at ${address}`);
});
