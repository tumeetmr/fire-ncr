import Fastify from "fastify";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ncrRoutes from "./routes/ncrs.js";
import lookupRoutes from "./routes/lookups.js";
import statsRoutes from "./routes/stats.js";
import authRoutes from "./routes/auth.js";
import notificationRoutes from "./routes/notifications.js";
import attachmentRoutes from "./routes/attachments.js";
import userRoutes from "./routes/users.js";
import emailLogRoutes from "./routes/email-log.js";
import configRoutes from "./routes/config.js";
import { registerCurrentUser } from "./lib/current-user.js";
import { ok, fail } from "./lib/respond.js";

// server/app.js lives one level down, so the repo root is the parent folder
const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, "..");

const app = Fastify({ logger: true });

// Only the website files are public — never server/, docs/, node_modules or .env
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

// An empty body with Content-Type: application/json is fine (POST /api/auth/logout has no body)
app.addContentTypeParser("application/json", { parseAs: "string" }, (request, body, done) => {
  if (!body) return done(null, undefined);
  try {
    done(null, JSON.parse(body));
  } catch (error) {
    error.statusCode = 400;
    done(error);
  }
});

// Catch-all: any crash answers with JSON instead of an HTML error page.
// The real error goes to our terminal; the browser only gets a short message
// (never send the raw error — it can leak file paths).
app.setErrorHandler((error, request, reply) => {
  // The client's mistake (bad JSON, wrong content type): say so with a 400, not a 500
  if (error.statusCode >= 400 && error.statusCode < 500) {
    return reply.status(400).send(fail({ _form: error.statusCode === 400 ? "The request body is not valid JSON" : "The request could not be read" }));
  }
  request.log.error(error);
  reply.status(500).send(fail({ server: "Something went wrong" }));
});

// Finds the current user on every /api request; must be added before the routes
registerCurrentUser(app);

app.register(authRoutes);
app.register(ncrRoutes);
app.register(attachmentRoutes);
app.register(notificationRoutes);
app.register(lookupRoutes);
app.register(statsRoutes);
app.register(userRoutes);
app.register(emailLogRoutes);
app.register(configRoutes);

// On Vercel, api/index.js hands requests to the app, so we only listen locally
if (!process.env.VERCEL) {
  app.listen({ port: 3000 }, (err, address) => {
    if (err) { console.error(err); process.exit(1); }
    console.log(`Server running at ${address}`);
  });
}

export default app;
