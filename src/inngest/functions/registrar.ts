import { inngest } from "../client";
import { db, rulings } from "@/db";
import { dunkWitnessed } from "../events";
import { SEATS, bench } from "@/inngest/flow-control";

/**
 * The Registrar — every ruling on the record, including the losing ones.
 *
 * `step.waitForEvent` is a one-shot pause: the first ruling that satisfies it
 * resumes the dunk and the pause is gone. Inngest does not throw the later
 * events away — it persists them and will still trigger any function whose
 * *trigger* they are — but until this function existed nothing in this app
 * was triggered by them, so a stranger beaten by half a second watched the
 * card vanish with no explanation. That was our gap, not the platform's.
 *
 * This function is deliberately NOT the arbiter. It writes a log and never
 * touches `dunks.verdict`; the conditional UPDATE in `witnessDunk` already
 * settled the race before this event was ever sent. Two functions both
 * claiming to decide the verdict is the bug, not the fix.
 */
export const registrar = inngest.createFunction(
  {
    id: "witness-registrar",
    name: "The Registrar",
    triggers: [{ event: dunkWitnessed }],

    // Serialise rulings per dunk so the trace reads in the order they landed,
    // and cap the total so a crowd arriving at one popular biscuit cannot
    // exhaust Neon's connection pool. Two constraints is the documented
    // maximum.
    //
    // Note this is not load-bearing for correctness: one UPDATE is the
    // guarantee. It buys an ordered story and a protected pool.
    //
    // Three seats, and one ruling per dunk at a time. A stranger is waiting
    // on the response to their swipe, so this is not bulk work and does not
    // stand down as early as the panel does. The per-dunk key is what keeps
    // two rulings on the same biscuit in order; it is not load-bearing for
    // correctness, since one UPDATE already decided the race.
    concurrency: [
      bench(SEATS.registrar),
      { key: "event.data.dunkId", limit: 1 },
    ],
  },
  async ({ event, step }) => {
    const { dunkId, verdict, witnessedBy, first } = event.data;

    await step.run("record-the-ruling", async () => {
      await db
        .insert(rulings)
        .values({ dunkId, verdict, witnessedBy, first })
        // A retry must not duplicate a ruling. The verdict can be refreshed
        // in place; who ruled and whether they were first cannot change.
        .onConflictDoUpdate({
          target: [rulings.dunkId, rulings.witnessedBy],
          set: { verdict },
        });
    });

    return { dunkId, witnessedBy, counted: first };
  }
);
