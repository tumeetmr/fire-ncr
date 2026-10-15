import Fastify from "fastify";
import "./db/index.js"
import "./db/seed.js"; // loads the sample data on an empty database (skips if already seeded)
import path from "node:path";
import { fileURLToPath } from "node:url";
import ncrRoutes from "./routes/ncrs.js";
import lookupRoutes from "./routes/lookups.js";
import statsRoutes from "./routes/stats.js";
import { ok, fail } from "./lib/respond.js";

// server/app.js lives one level down, so the repo root is the parent folder
const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, "..");

const app = Fastify({ logger: true });

// Only the website files are public — never server/, docs/, node_modules or the .sqlite file
const publicDirs = ["/pages/", "/css/", "/js/", "/assets/"];

// On Vercel the CDN serves the website files, so the static plugin is only loaded locally.
// (It also can't load on Vercel: it require()s content-disposition, which is ESM-only.)
if (!process.env.VERCEL) {
  const { default: fastifyStatic } = await import("@fastify/static");
  app.register(fastifyStatic, {
    root: repoRoot,
    allowedPath: (pathName) =>
      pathName === "/" || pathName === "/index.html" || publicDirs.some((dir) => pathName.startsWith(dir)),
  });
}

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

// On Vercel, api/index.js hands requests to the app, so we only listen locally
if (!process.env.VERCEL) {
  app.listen({ port: 3000 }, (err, address) => {
    if (err) { console.error(err); process.exit(1); }
    console.log(`Server running at ${address}`);
  });
}

export default app;
