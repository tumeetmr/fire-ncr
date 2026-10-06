// Vercel entrypoint: Vercel only detects server.js / app.js / index.js at the root or in src/,
// and the file must import fastify itself. The routes and plugins live in server/app.js.
import Fastify from "fastify";
import registerApp from "./server/app.js";

const app = Fastify({ logger: true });

await registerApp(app);

app.listen({ port: Number(process.env.PORT) || 3000 }, (err, address) => {
  if (err) { console.error(err); process.exit(1); }
  console.log(`Server running at ${address}`);
});
