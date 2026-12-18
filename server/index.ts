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

/*
 * Go down quietly, and do not take a step with you.
 *
 * Render sends SIGTERM on every deploy and the process just died, which pnpm
 * reported as `ELIFECYCLE Command failed` -- three of those in one 35-minute
 * window, all of them deploys, all of them looking like crashes in the log
 * next to real errors.
 *
 * The noise is the small half. The large half is that Inngest drives this
 * worker by HTTP: a step is a request in flight. Dying mid-request makes that
 * step fail and be retried, which on a free instance is exactly when the
 * retry is most expensive. Closing the listener lets what is in flight finish
 * and refuses nothing new, so a deploy costs no retries at all.
 *
 * Exit 0, because being asked to stop is not a failure.
 */
function shutdown(signal: string) {
  console.log(`[apparatus] ${signal}: closing the bench, finishing what is in flight.`);
  server.close(() => {
    console.log("[apparatus] closed.");
    process.exit(0);
  });
  // Render's own grace period is 30s; take less of it than that, and never
  // hang forever because one socket will not go.
  setTimeout(() => {
    console.log("[apparatus] grace period over, exiting anyway.");
    process.exit(0);
  }, 10_000).unref();
}

/*
 * A stray rejection must not take the apparatus down.
 *
 * Most of this codebase is careful -- recordStage catches its own writes,
 * every realtime publish ends in .catch(() => undefined) -- but "most" is not
 * a guarantee, and Node's default for an unhandled rejection is to kill the
 * process. One forgotten await in one function would take every other dunk
 * with it. Log it loudly, keep serving: a stale stage note is survivable, an
 * apparatus that is not listening is not.
 */
process.on("unhandledRejection", (reason) => {
  console.error("[apparatus] unhandled rejection, still serving:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("[apparatus] uncaught exception, still serving:", err);
});

const server = honoServe({ fetch: app.fetch, port, hostname: "0.0.0.0" }, (info) => {
  console.log(`[apparatus] listening on 0.0.0.0:${info.port}, ${functions.length} functions`);
  startKeepAlive();
  // After the listener exists, or we would be asking Inngest to fetch from a
  // port that is not open yet.
  void announce();
});

for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.on(sig, () => shutdown(sig));
}
