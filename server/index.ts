import { serve as honoServe } from "@hono/node-server";
import { Hono } from "hono";
import { serve } from "inngest/hono";
import { inngest } from "../src/inngest/client";
import { functions } from "../src/inngest/functions";
import { startKeepAlive } from "./keep-alive";

/**
 * THE APPARATUS — the durable worker.
 *
 * This is the only process Inngest ever calls. The web front end on Vercel
 * sends events and reads the ledger; it never talks to this service directly.
 *
 * It lives on Render rather than on Vercel for one real reason: Render web
 * services have no per-request timeout, so a long dunk is not racing a 300
 * second function ceiling. The cost of that is cold starts, which is what
 * ./keep-alive.ts is for.
 */
const app = new Hono();

const bootedAt = Date.now();

/**
 * Liveness, and the thing the keep-alive pings. Deliberately does not touch
 * Postgres: a health check that wakes a scale-to-zero database every ten
 * minutes would keep the database awake too, for no reason.
 */
app.get("/health", (c) =>
  c.json({
    status: "awake",
    service: "the-dunk-apparatus",
    functions: functions.length,
    uptimeSeconds: Math.round((Date.now() - bootedAt) / 1000),
    at: new Date().toISOString(),
  })
);

app.get("/", (c) =>
  c.text(
    "THE DUNK — the Apparatus.\n\n" +
      "This is the durable worker. There is nothing to look at here.\n" +
      "The biscuit is elsewhere.\n\n" +
      "  /health        liveness\n" +
      "  /api/inngest   where Inngest calls to execute a step\n"
  )
);

app.on(["GET", "POST", "PUT"], "/api/inngest", serve({ client: inngest, functions }));

const port = Number(process.env.PORT ?? 3001);

honoServe({ fetch: app.fetch, port, hostname: "0.0.0.0" }, (info) => {
  console.log(`[apparatus] listening on 0.0.0.0:${info.port}, ${functions.length} functions`);
  startKeepAlive();
});
