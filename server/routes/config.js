// Settings the browser needs before anyone signs in. Open to signed-out visitors (PUBLIC_PREFIXES in ../lib/access.js).
// demoMode turns on the demo tools (js/components/demo-tools.js): one-click sign-in and quick fill.
// Read from .env: DEMO_MODE=true turns it on (on Vercel, set DEMO_MODE in the project's environment variables).

import { ok } from "../lib/respond.js";

const demoMode = () => process.env.DEMO_MODE === "true";

export default async function configRoutes(app) {
  app.get("/api/config", async () => ok({ demoMode: demoMode() }));
}
