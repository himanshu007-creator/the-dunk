import { sql } from "drizzle-orm";
import { inngest } from "../client";
import { SEATS, bench } from "@/inngest/flow-control";
import { db, dunks, ledgerBatches, measurements } from "@/db";
import { recordStage } from "@/db/queries";
import { ASSAY_PROPERTIES, assayComplete, assayMeasured } from "../events";

/**
 * DAY 11 — batchEvents. Twelve writes become three.
 *
 * The Assay Panel produces twelve measurements per dunk, each arriving as its
 * own event. Written naively that is twelve round trips to Postgres. Batched
 * five at a time it is three, and the Ledger says so on the record.
 *
 * This function exists on its own because it has to: batchEvents cannot be
 * combined with cancelOn, priority, debounce, rateLimit or idempotency, all of
 * which the orchestrator needs. The constraint is real, and it is the reason
 * the Apparatus has the shape it has.
 */
export const crumbLedger = inngest.createFunction(
  {
    id: "crumb-ledger",
    name: "The Crumb Ledger",
    triggers: [{ event: assayMeasured }],
    // maxSize 5 and timeout 30s are the free tier's ceilings, not our choice.
    batchEvents: { maxSize: 5, timeout: "30s" },
    // Twelve measurements arrive at once and batch into three writes, so
    // three runs can be eligible together. Being unhurried is the entire
    // point of batching, so it stands down as early as the panel does.
    concurrency: [bench(SEATS.ledger)],
  },
  async ({ events, step }) => {
    const rows = events.map((e) => ({
      dunkId: e.data.dunkId,
      property: e.data.property,
      value: e.data.value,
      finding: e.data.finding,
    }));

    // One insert for up to five measurements. This is the entire lesson.
    const written = await step.run("write-ledger", async () => {
      await db.insert(measurements).values(rows);
      await db.insert(ledgerBatches).values({
        size: rows.length,
        dunkIds: [...new Set(rows.map((r) => r.dunkId))].join(","),
      });
      return rows.length;
    });

    // Tally per dunk, then tell the orchestrator when a panel has finished.
    const dunkIds = [...new Set(rows.map((r) => r.dunkId))];

    for (const dunkId of dunkIds) {
      const inThisBatch = rows.filter((r) => r.dunkId === dunkId).length;

      const total = await step.run(`tally-${dunkId}`, async () => {
        const [row] = await db
          .update(dunks)
          .set({
            measurements: sql`${dunks.measurements} + ${inThisBatch}`,
            ledgerWrites: sql`${dunks.ledgerWrites} + 1`,
          })
          .where(sql`${dunks.id} = ${dunkId}`)
          .returning({ measurements: dunks.measurements, ledgerWrites: dunks.ledgerWrites });
        return row ?? { measurements: 0, ledgerWrites: 0 };
      });

      if (total.measurements >= ASSAY_PROPERTIES.length) {
        // The Dunk used to write this line itself, from the payload below,
        // because it sat and waited for this event. It no longer waits -- a
        // dunker should not queue behind twelve panellists measuring aroma --
        // so the only place that still knows these counts is here, which is
        // also where they were always true first.
        //
        // Not a step: the same fire-and-forget as the dunk's own `ping`. A
        // failed stage note must never cost a measurement that is already
        // committed to the ledger.
        void recordStage({
          dunkId,
          stage: 11,
          primitive: "batchEvents",
          label: "ledger-reported",
          detail:
            `${total.measurements} measurements committed in ${total.ledgerWrites} ledger writes.`,
        });

        await step.sendEvent(`panel-complete-${dunkId}`, assayComplete.create({
          dunkId,
          measurements: total.measurements,
          ledgerWrites: total.ledgerWrites,
        }));
      }
    }

    return { written, dunks: dunkIds.length };
  }
);
