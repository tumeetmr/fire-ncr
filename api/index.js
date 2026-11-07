import app from "../server/app.js";

// Vercel runs this file as a function; it passes each /api/* request to Fastify
export default async function handler(req, res) {
  await app.ready();
  app.server.emit("request", req, res);
}
