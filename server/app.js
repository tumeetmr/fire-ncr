import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
import path from "node:path";
import { fileURLToPath } from "node:url";

// server/app.js lives one level down, so the repo root is the parent folder
const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, "..");

const app = Fastify({ logger: true });

app.register(fastifyStatic, { root: repoRoot });

app.get("/api/health", async () => {
  return { ok: true };
});

app.listen({ port: 3000 }, (err, address) => {
  if (err) { console.error(err); process.exit(1); }
  console.log(`Server running at ${address}`);
});
