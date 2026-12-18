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

/**
 * Tell Inngest what we serve, every time we boot.
 *
 * This is here because its absence cost two days of a bug that looked like
 * something else entirely. The Coroner was added, deployed, and served --
 * /health reported eight functions -- and Inngest Cloud went on running a
 * registration of SEVEN from the morning before, because nothing had ever
 * told it otherwise. Render does not notify Inngest on deploy, and Inngest
 * does not poll.
 *
 * The failure mode is the nasty kind: function CODE is fetched from this
 * server, so code changes appear to work immediately, while function CONFIG
 * -- triggers, concurrency, retries, timeouts -- lives in the registration
 * and silently does not. So the Coroner never ran, and every seat I tuned in
 * flow-control.ts was decoration until the moment somebody synced by hand.
 *
 * A PUT to our own serve endpoint is what the Inngest CLI does. Doing it on
 * boot means a deploy cannot drift from what is registered, which is the only
 * version of this that does not depend on remembering.
 *
 * Skipped in dev, where the Dev Server discovers us instead.
 */
async function announce() {
  const base = process.env.RENDER_EXTERNAL_URL;
  if (!base || process.env.INNGEST_DEV) return;
  try {
    const res = await fetch(`${base}/api/inngest`, { method: "PUT" });
    console.log(`[apparatus] registered ${functions.length} functions with Inngest: ${res.status}`);
  } catch (err) {
    // Not fatal. The app still serves; it is the registration that is stale,
    // and saying so is more use than crashing on boot over it.
    console.error("[apparatus] could not register with Inngest:", err);
  }
}

honoServe({ fetch: app.fetch, port, hostname: "0.0.0.0" }, (info) => {
  console.log(`[apparatus] listening on 0.0.0.0:${info.port}, ${functions.length} functions`);
  startKeepAlive();
  // After the listener exists, or we would be asking Inngest to fetch from a
  // port that is not open yet.
  void announce();
});
