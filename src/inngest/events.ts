import { eventType } from "inngest";
import { z } from "zod";

/**
 * Event vocabulary of the Apparatus.
 *
 * Zod schemas are Standard Schema compliant, so Inngest validates these at
 * runtime as well as compile time. No `.default()` or `.transform()` anywhere:
 * `eventType` rejects schemas whose input and output types differ.
 */

const doctrine = z.enum(["fisher", "plunge"]);

/** The assay properties examined in parallel. One fanned-out run each. */
export const ASSAY_PROPERTIES = [
  "porosity",
  "glaze-integrity",
  "thermal-shock",
  "crumb-cohesion",
  "tea-viscosity",
  "grip-angle",
  "coating-seal",
  "moisture-ingress",
  "flexural-reserve",
  "aroma-release",
  "dimensional-tolerance",
  "operator-steadiness",
] as const;

export type AssayProperty = (typeof ASSAY_PROPERTIES)[number];

/** Day 1, 2, 4, 5, 6, 9, 10, 12 — the orchestrator's trigger. */
export const dunkRequested = eventType("dunk/requested", {
  schema: z.object({
    dunkId: z.string(),
    dunkerId: z.string(),
    biscuitId: z.string(),
    teaTempC: z.number().min(-273).max(1000),
    /** How long the dunker intends to hold it under. Their call, their biscuit. */
    requestedSeconds: z.number().min(0.5).max(12),
    /** How deep they stopped the swinging hand, in mm. Day 12 may overrule it. */
    requestedDepthMm: z.number().min(4).max(26),
    dunkerName: z.string().max(40).optional(),
    /**
     * ISO-3166 alpha-2, from Vercel's edge. The row is opened by the worker,
     * not the Server Action, so the only way a dunker's country reaches the
     * record is by riding along on the request that starts the run.
     */
    country: z.string().length(2).optional(),
    /** The cup they made, carried so the certificate can show it. */
    cupColor: z.string().max(9).optional(),
    cupText: z.string().max(18).optional(),
  }),
});

/** Day 5 — you lost your nerve and withdrew the biscuit. */
export const dunkAborted = eventType("dunk/aborted", {
  schema: z.object({ dunkId: z.string(), dunkerId: z.string() }),
});

/** Day 5 — the tea went cold. The dunk is void; nothing can be concluded. */
export const teaWentCold = eventType("dunk/tea.cold", {
  schema: z.object({ dunkId: z.string(), dunkerId: z.string() }),
});

/** Day 9 — fanned out, one event per property under examination. */
export const assayRequested = eventType("dunk/assay.requested", {
  schema: z.object({
    dunkId: z.string(),
    property: z.enum(ASSAY_PROPERTIES),
    biscuitId: z.string(),
    teaTempC: z.number(),
    doctrine,
    immersionMm: z.number(),
  }),
});

/** Day 11 — batched into the Crumb Ledger five at a time. */
export const assayMeasured = eventType("dunk/assay.measured", {
  schema: z.object({
    dunkId: z.string(),
    property: z.enum(ASSAY_PROPERTIES),
    value: z.number(),
    finding: z.string(),
  }),
});

/** Day 11 -> Day 4 — the ledger reports the panel has finished. */
export const assayComplete = eventType("dunk/assay.complete", {
  schema: z.object({
    dunkId: z.string(),
    measurements: z.number(),
    ledgerWrites: z.number(),
  }),
});

/** Day 4 — a stranger has ruled on the biscuit's structural integrity. */
export const dunkWitnessed = eventType("dunk/witnessed", {
  schema: z.object({
    dunkId: z.string(),
    verdict: z.enum(["survived", "lost"]),
    witnessedBy: z.string().max(40),
    /**
     * Whether this ruling won the claim on the row.
     *
     * Decided in Postgres, not here: two strangers can press at the same
     * instant and only one conditional UPDATE can succeed. This field
     * reports that outcome so the parked run can filter on it rather than
     * resuming on whichever HTTP request happened to arrive first.
     */
    first: z.boolean(),
  }),
});

/** Day 8 — fired on every slider movement, collapsed by debounce. */
export const previewRequested = eventType("dunk/preview.requested", {
  schema: z.object({
    dunkerId: z.string(),
    biscuitId: z.string(),
    teaTempC: z.number(),
    immersionMm: z.number(),
    seconds: z.number(),
  }),
});

/** Day 7 — the Kettle. Rate-limited, because kettles are. */
export const narrationRequested = eventType("dunk/narration.requested", {
  schema: z.object({
    dunkId: z.string(),
    biscuitName: z.string(),
    verdict: z.enum(["survived", "lost"]),
    soakedMm: z.number(),
    criticalMm: z.number(),
    doctrine,
  }),
});

export const allEvents = [
  dunkRequested, dunkAborted, teaWentCold, assayRequested, assayMeasured,
  assayComplete, dunkWitnessed, previewRequested, narrationRequested,
];
