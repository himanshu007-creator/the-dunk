import { inngest } from "../client";
import { db, rulings } from "@/db";
import { dunkWitnessed } from "../events";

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
    // One at a time, account-wide. Recording a ruling is a single INSERT and
    // an UPDATE; serialising them costs nothing anybody can perceive and it
    // keeps the Registrar out of the way of the two functions that someone
    // is sitting and waiting on. The plan ceiling is five and the budget is
    // spent: two for the Apparatus, two for the panel, one here.
    concurrency: [
      { key: "event.data.dunkId", limit: 1 },
      { limit: 1 },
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
