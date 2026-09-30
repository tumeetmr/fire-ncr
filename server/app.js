import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ncrRoutes from "./routes/ncrs.js";
import lookupRoutes from "./routes/lookups.js";
import statsRoutes from "./routes/stats.js";

// server/app.js lives one level down, so the repo root is the parent folder
const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, "..");

// Load SMTP settings etc. from .env if there is one (it is gitignored)
try { process.loadEnvFile(path.join(repoRoot, ".env")); } catch { /* no .env — use defaults */ }

const app = Fastify({ logger: true });

app.register(fastifyStatic, { root: repoRoot });

app.get("/api/health", async () => {
  return { ok: true };
});

app.register(ncrRoutes);
app.register(lookupRoutes);
app.register(statsRoutes);

app.listen({ port: 3000 }, (err, address) => {
  if (err) { console.error(err); process.exit(1); }
  console.log(`Server running at ${address}`);
});
