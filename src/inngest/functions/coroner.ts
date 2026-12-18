import { and, eq, notInArray } from "drizzle-orm";
import { inngest } from "../client";
import { db, dunks } from "@/db";
import { SEATS, bench } from "@/inngest/flow-control";

/**
 * The Coroner — the only thing in the Apparatus that can declare a dunk over
 * without a verdict.
 *
 * Until this existed, a dunk had no way to finish badly. `status` was only
 * ever moved forward by the step that succeeded, so a run that threw, or one
 * the dunker cancelled, left its row exactly as the last good step had left
 * it: `assaying`, forever. The result page read that as "the Apparatus is
 * working", said so to somebody who was no longer being served by anything,
 * and polled for a change that could never come. Nine rows in production were
 * in that state. `dunks.failure_reason` and `status = 'cancelled'` were both
 * read by that page and written by nothing at all.
 *
 * So: two internal triggers, one statement, and no guesswork.
 *
 *   inngest/function.failed     — retries exhausted, or a NonRetriableError
 *   inngest/function.cancelled  — cancelOn fired (Day 5)
 *
 * WHY THERE IS NO TRIGGER FILTER. Both payloads carry `run_id`; only the
 * failure payload carries the original event, so there is no one field to
 * filter on that exists in both. There does not need to be. The Dunk writes
 * its own `runId` into the row in `open-the-record`, and nothing else ever
 * does, so `where run_id = ...` IS the filter: a failing Capillary Service,
 * Kettle or panellist carries a run id that matches no row and the statement
 * touches nothing. That beats guessing at the `<app>-<fn>` id format, which
 * is the kind of string that changes under you without telling anyone.
 *
 * WHY THE STATUS GUARD IS LOAD-BEARING. `dunk.ts` ends by throwing a
 * NonRetriableError on purpose whenever the physics loses the biscuit — that
 * is Day 2's headline, a biscuit at the bottom of a cup being the canonical
 * thing no retry can help with. Inngest therefore marks every properly-lost
 * biscuit as a failed run, and by then `record-the-verdict` has already
 * written `status = 'lost'`. Without `notInArray` below, this function would
 * overwrite every real result with "the run failed" and the Day 2 joke would
 * eat its own page.
 *
 * It never fabricates. If it cannot find a row it says nothing, and the read
 * side on /dunk/[id] falls back to noticing the silence instead.
 */

/** A settled dunk is somebody's result. The Coroner does not touch those. */
const ALREADY_SETTLED = ["survived", "lost"];

export const coroner = inngest.createFunction(
  {
    id: "the-coroner",
    name: "The Coroner",
    triggers: [
      { event: "inngest/function.failed" },
      { event: "inngest/function.cancelled" },
    ],

    // Four seats, and the reasoning for one is in flow-control.ts: a small
    // ceiling against a SHARED count means "only on an idle bench", and this
    // function exists to run precisely when the bench is not idle.
    //
    // Which was the second of two bugs. The first was that this function was
    // not registered with Inngest at all for two days -- see announce() in
    // server/index.ts -- so no seat of any size would have helped.
    concurrency: [bench(SEATS.coroner)],
  },
  async ({ event, step }) => {
    const data = event.data as {
      run_id?: string;
      error?: { message?: string } | null;
    };
    const runId = data.run_id;
    if (!runId) return { closed: false, why: "no run id on the payload" };

    const cancelled = event.name === "inngest/function.cancelled";

    // The machine's own sentence where there is one. These are already
    // written in the Apparatus's voice -- "the tea is cold and the panel has
    // gone home" -- so paraphrasing them would only make them worse.
    const why = cancelled
      ? "You called it off. The run was cancelled part-way through, so nothing was measured to a conclusion and nothing will be ruled on."
      : (data.error?.message?.trim() ||
         "The Apparatus stopped without saying why. The biscuit is unaccounted for.");

    const closed = await step.run("write-the-certificate", async () =>
      db
        .update(dunks)
        .set({
          status: cancelled ? "cancelled" : "failed",
          failureReason: why,
          settledAt: new Date(),
        })
        .where(
          and(
            // The run id is the filter: only The Dunk writes one of these.
            eq(dunks.runId, runId),
            // And the guard, without which every lost biscuit gets
            // overwritten by Day 2's deliberate throw. See above.
            notInArray(dunks.status, ALREADY_SETTLED)
          )
        )
        .returning({ id: dunks.id })
    );

    return { closed: closed.length > 0, dunkId: closed[0]?.id ?? null, runId };
  }
);
