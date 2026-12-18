import { inngest } from "../client";
import { assayMeasured, assayRequested } from "../events";
import { type Doctrine, biscuitById, criticalSoakMm, safeDunkSeconds } from "@/lib/washburn";
import { SEATS, bench } from "@/inngest/flow-control";

/**
 * DAY 9 — fan-out target. One run per property under examination.
 *
 * Twelve properties are examined in parallel by twelve independent runs, which
 * is eleven more runs than any reasonable person would use to decide whether to
 * put a biscuit in some tea.
 *
 * Fan-out by event rather than by parallel step.invoke, for two reasons: event
 * fan-out cannot return results (so each panellist must report by event, which
 * is what feeds Day 11), and twelve concurrent invokes would exceed the free
 * tier's five-concurrent-step ceiling on its own.
 */
/** Stable, arbitrary, and cheap. Not a security primitive; a dice roll. */
const hash = (s: string) =>
  [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

export const assayPanel = inngest.createFunction(
  {
    id: "assay-panel",
    name: "The Assay Panel",
    triggers: [{ event: assayRequested }],
    // One panellist per property, and the fewest seats at the bench.
    //
    // Twelve properties fan out to twelve runs. The old per-property limit of
    // 4 capped nothing in practice: each property gets exactly one event per
    // dunk, so twelve distinct keys meant twelve runs eligible at once. They
    // did not so much exceed the ceiling as sit on it, and what queued behind
    // them was The Dunk resuming from its wait -- the dunker's own verdict,
    // seventh in line behind twelve panellists measuring aroma.
    //
    // Two seats on the shared bench means the panel stands down as soon as
    // the bench is busy, which is the whole reason the weights differ. It
    // still finishes in a few waves and nobody is watching the panel.
    concurrency: [
      bench(SEATS.panel),
      { key: "event.data.property", limit: 1 },
    ],
  },
  async ({ event, step }) => {
    const { dunkId, property, biscuitId, teaTempC, doctrine, immersionMm } = event.data;


    /*
     * Not a step, and that is the point.
     *
     * This was `step.run("examine", ...)`, which bought nothing and cost a
     * round-trip. Every step boundary is an HTTP request from Inngest to the
     * worker, and the worker is one free Render instance; the panel is the
     * single biggest consumer of both. Measured at three concurrent dunkers:
     * 70 of 100 runs in the window were panellists, queueing a median of 54
     * seconds. Twelve panellists x one needless step is twelve needless
     * requests per dunk against the thing everyone else is queueing for.
     *
     * A step earns its round-trip by being non-deterministic or expensive to
     * repeat -- I/O, a clock, randomness. This is a switch over values that
     * arrived in the event, calling two pure functions. Replaying it gives
     * the same answer for free, which is precisely why memoising it is
     * waste. The sendEvent below stays a step, because sending is the part
     * that must happen exactly once.
     */
    const measurement = (() => {
      const biscuit = biscuitById(biscuitId);
      if (!biscuit) return { value: 0, finding: "Specimen absent. Panel adjourned." };

      const safe = safeDunkSeconds(biscuit, teaTempC, immersionMm);
      const critical = criticalSoakMm(biscuit);

      // Each panellist measures the one quantity they care about, and reports
      // it with the confidence of somebody who has never measured anything else.
      switch (property) {
        case "porosity":
          return { value: biscuit.poreUm, finding: `Effective hydraulic pore diameter ${biscuit.poreUm.toFixed(1)} um. Within tolerance for a ${biscuit.name}.` };
        case "glaze-integrity":
          return { value: biscuit.coating ? 1 : 0, finding: biscuit.coating ? `${biscuit.coating.kind} seal present and load-bearing.` : "No seal. The crumb is open to the tea on all sides." };
        case "thermal-shock":
          return { value: teaTempC, finding: `Tea at ${teaTempC.toFixed(0)} C. ${teaTempC > 85 ? "Aggressive. The liquid is thin and eager." : "Civilised."}` };
        case "crumb-cohesion":
          return { value: biscuit.wetStrengthKPa, finding: `Soaked flexural strength ${biscuit.wetStrengthKPa} kPa. ${biscuit.wetStrengthKPa < 4 ? "Structurally pessimistic." : "Adequate."}` };
        case "tea-viscosity":
          return { value: teaTempC, finding: "Viscosity falls as the tea heats, so hot tea wicks faster and kills sooner. Counter-intuitive, well established." };
        case "grip-angle":
          return { value: immersionMm, finding: `Hand aimed ${immersionMm.toFixed(1)} mm below the surface. ${immersionMm < 12 ? "A shallow edge grip, per Fisher." : "Deep. Held like a cafetiere plunger, and noted without comment."}` };
        case "coating-seal":
          return { value: biscuit.coating?.poreFactor ?? 1, finding: `Pore factor ${(biscuit.coating?.poreFactor ?? 1).toFixed(2)}. A sealed face is worth more than a thick one.` };
        case "moisture-ingress":
          return { value: safe, finding: `Predicted survivable immersion ${safe.toFixed(2)} s at ${immersionMm.toFixed(1)} mm.` };
        case "flexural-reserve":
          return { value: critical, finding: `Carries ${critical.toFixed(1)} mm of soaked overhang before the cantilever yields.` };
        case "aroma-release":
          return { value: 10, finding: "Dunking is widely said to release ten times the flavour. We have not verified this and neither has anybody else." };
        case "dimensional-tolerance":
          return { value: biscuit.thicknessMm, finding: `Thickness ${biscuit.thicknessMm} mm. Width is not measured: it cancels in the cantilever and cannot save you.` };
        case "operator-steadiness":
          // Was Math.random(), which is the one thing in this whole block
          // that is not a function of the event -- and therefore the only
          // reason it ever needed to be a step. A hash of the dunk id is
          // just as arbitrary, varies per dunk exactly as before, and gives
          // the same answer on a replay instead of quietly reassessing the
          // operator every time the run is resumed.
          return { value: 60 + (hash(dunkId) % 41), finding: "Operator assessed by the panel. The panel has concerns it cannot substantiate." };
      }
    })();

    // Day 11 feed: the panellist reports to the Crumb Ledger, which batches.
    await step.sendEvent("report-to-ledger", assayMeasured.create({
      dunkId, property, value: measurement.value, finding: measurement.finding,
    }));
  }
);
