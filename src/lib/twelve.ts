/**
 * The twelve, as the Apparatus performs them.
 *
 * Stage pings from the orchestrator carry a `day`, so the contraption lights
 * the matching rung as the run advances. Every `doc` below was checked to
 * return 200; the `?ref=` is the build-a-thon's own tracking parameter, kept
 * so Inngest can see where the traffic came from.
 */
export type Rung = {
  day: number;
  primitive: string;
  /** What it does here, in the Apparatus's own voice. */
  gag: string;
  /** The real configuration, quoted from the source. */
  config: string;
  file: string;
  doc: string;
};

const ref = (path: string, day: number) =>
  `https://www.inngest.com/docs/${path}?ref=12-days-of-workflows-day-${day}`;

export const TWELVE: Rung[] = [
  {
    day: 1,
    primitive: "step.run",
    gag: "Every stage is durable and memoized. The Apparatus does not re-dunk. It cannot.",
    config: `step.run("open-the-record", () => db.insert(dunks)...)`,
    file: "src/inngest/functions/dunk.ts",
    doc: ref("durable-execution/primitives/step-run", 1),
  },
  {
    day: 2,
    primitive: "NonRetriableError",
    gag: "A biscuit at the bottom of the tea is not a transient fault. There is nothing to retry.",
    config: `throw new NonRetriableError("The biscuit has structurally failed…")`,
    file: "src/inngest/functions/dunk.ts",
    doc: ref("durable-execution/guides-and-advanced/error-handling/inngest-errors", 2),
  },
  {
    day: 3,
    primitive: "step.invoke",
    gag: "Porous-media physics is the least reliable instrument in the kitchen. It is asked up to ten times.",
    config: `step.invoke("measure-capillary-front", { function: capillaryService, timeout: "5m" })`,
    file: "src/inngest/functions/capillary-service.ts",
    doc: ref("durable-execution/primitives/step-invoke", 3),
  },
  {
    day: 4,
    primitive: "step.waitForEvent",
    gag: "Structural integrity is an empirical claim. A stranger must observe it, or the biscuit stays in superposition.",
    config: `step.waitForEvent("await-the-witness", { event: dunkWitnessed, match: "data.dunkId", timeout: "48h" })`,
    file: "src/inngest/functions/dunk.ts",
    doc: ref("durable-execution/primitives/step-waitforevent", 4),
  },
  {
    day: 5,
    primitive: "step.sleepUntil + cancelOn",
    gag: "The immersion itself. Lose your nerve, or let the tea go cold, and the run is cancelled mid-dunk.",
    config: `step.sleepUntil(\`immerse-\${hand}\`, withdrawAt)`,
    file: "src/inngest/functions/dunk.ts",
    doc: ref("durable-execution/guides-and-advanced/cancellation/events", 5),
  },
  {
    day: 6,
    primitive: "concurrency",
    gag: "One biscuit per customer. One cup. One mouth.",
    config: `concurrency: [{ scope: "account", key: '"the-apparatus"', limit: 3 }, { key: "event.data.dunkerId", limit: 1 }]`,
    file: "src/inngest/functions/dunk.ts",
    doc: ref("durable-execution/flow-control/concurrency", 6),
  },
  {
    day: 7,
    primitive: "throttle",
    gag: "The Kettle narrates the verdict. A kettle boils only so fast, and so does the free tier.",
    config: `throttle: { limit: 4, period: "10s", burst: 2 }`,
    file: "src/inngest/functions/the-kettle.ts",
    doc: ref("durable-execution/flow-control/throttling", 7),
  },
  {
    day: 8,
    primitive: "debounce",
    gag: "Stop fiddling with the temperature. Every slider nudge collapses into one risk preview.",
    config: `debounce: { period: "3s", key: "event.data.dunkerId", timeout: "20s" }`,
    file: "src/inngest/functions/risk-preview.ts",
    doc: ref("durable-execution/flow-control/debounce", 8),
  },
  {
    day: 9,
    primitive: "fan-out",
    gag: "Twelve assay panellists, each its own run. None of them can answer the question alone.",
    config: `step.sendEvent("summon-the-panel", ASSAY_PROPERTIES.map(...))`,
    file: "src/inngest/functions/assay-panel.ts",
    doc: ref("durable-execution/guides-and-advanced/patterns/fan-out", 9),
  },
  {
    day: 10,
    primitive: "priority",
    gag: "The tea is going cold. This is now urgent.",
    config: `priority: { run: "event.data.teaTempC < 55 ? 120 : 0" }`,
    file: "src/inngest/functions/dunk.ts",
    doc: ref("durable-execution/flow-control/priority", 10),
  },
  {
    day: 11,
    primitive: "batchEvents",
    gag: "The Crumb Ledger writes five at a time. Twelve measurements become three writes.",
    config: `batchEvents: { maxSize: 5, timeout: "30s" }`,
    file: "src/inngest/functions/crumb-ledger.ts",
    doc: ref("durable-execution/flow-control/batching", 11),
  },
  {
    day: 12,
    primitive: "group.experiment + scoring",
    gag: "You aim the depth; the experiment decides whether the hand holds it or slips deeper. Scored on real survival, by a verdict that arrives hours later from a different run.",
    config: `group.experiment("dunk-doctrine", { variants: { steady, slip }, select: experiment.weighted(...) })`,
    file: "src/inngest/functions/dunk.ts",
    doc: ref("agent-evals/experiments", 12),
  },
];

export const rungByDay = (day: number) => TWELVE.find((r) => r.day === day);
