import Fastify from "fastify";

const app = Fastify({ logger: true });

app.get("/api/health", async () => {
  return { ok: true };
});

app.listen({ port: 3000 }, (err, address) => {
  if (err) { console.error(err); process.exit(1); }
  console.log(`Server running at ${address}`);
});
