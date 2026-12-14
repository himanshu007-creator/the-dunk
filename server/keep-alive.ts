/**
 * Keeping a free Render web service awake.
 *
 * Render spins a free service down after 15 minutes without inbound traffic,
 * and the cold start that follows is roughly a minute. That matters here for
 * one specific reason: Inngest calls back into this service once per step, so
 * a sleeping Apparatus turns a four minute dunk into a much longer one, and a
 * judge opening the site cold waits for a machine that is still waking up.
 *
 * Two mechanisms, because they fail in different directions:
 *
 *   1. This self-ping prevents sleep. It must hit the *public* URL, not
 *      localhost: Render decides what counts as traffic at its proxy, and a
 *      request to 127.0.0.1 never reaches it.
 *
 *   2. A GitHub Actions cron (.github/workflows/keep-alive.yml) wakes the
 *      service if it ever does sleep, which this cannot do, since a sleeping
 *      process cannot ping anything.
 *
 * Free tier allows 750 instance-hours a month against roughly 730 hours in a
 * month, so one always-on free service fits inside the allowance.
 */

/** Comfortably inside Render's 15 minute idle window. */
const INTERVAL_MS = 10 * 60 * 1000;

export function startKeepAlive(): void {
  const url = process.env.RENDER_EXTERNAL_URL;

  if (!url) {
    console.log("[keep-alive] RENDER_EXTERNAL_URL not set; not on Render, standing down.");
    return;
  }
  if (process.env.KEEP_ALIVE === "off") {
    console.log("[keep-alive] disabled by KEEP_ALIVE=off.");
    return;
  }

  const target = `${url.replace(/\/$/, "")}/health`;
  console.log(`[keep-alive] pinging ${target} every ${INTERVAL_MS / 60000} minutes.`);

  const timer = setInterval(() => {
    // ponytail: no retry, no backoff. A missed ping costs one interval, and
    // the next one is ten minutes away; the Actions cron is the real backstop.
    void fetch(target, {
      method: "GET",
      headers: { "user-agent": "the-dunk-keep-alive" },
      signal: AbortSignal.timeout(20_000),
    }).catch((err: unknown) => {
      console.warn(`[keep-alive] ping failed: ${(err as Error).message}`);
    });
  }, INTERVAL_MS);

  // Do not hold the process open on shutdown.
  timer.unref?.();
}
