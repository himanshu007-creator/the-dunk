import { boolean, integer, pgTable, real, serial, text, timestamp, index, uniqueIndex } from "drizzle-orm/pg-core";

/** One dunk. One biscuit. One chance. */
export const dunks = pgTable("dunks", {
  id: text("id").primaryKey(),
  dunkerId: text("dunker_id").notNull(),
  dunkerName: text("dunker_name"),
  biscuitId: text("biscuit_id").notNull(),
  teaTempC: real("tea_temp_c").notNull(),

  // Day 12 attribution. Persisted so a verdict arriving hours later, from a
  // different run, can still be scored against the variant that produced it.
  runId: text("run_id"),
  experimentName: text("experiment_name"),
  doctrine: text("doctrine"),

  // How deep the dunker aimed, and how deep the hand actually went. They
  // differ whenever Day 12 drew `slip`, and that gap is the experiment.
  requestedDepthMm: real("requested_depth_mm"),
  immersionMm: real("immersion_mm"),

  // The cup the dunker made. Kept here rather than in localStorage so a
  // shared link and its certificate show their cup, not a generic one.
  cupColor: text("cup_color"),
  cupText: text("cup_text"),

  // Physics, as computed.
  immersionSeconds: real("immersion_seconds"),
  soakedMm: real("soaked_mm"),
  criticalMm: real("critical_mm"),
  safeSeconds: real("safe_seconds"),
  predictedSurvival: boolean("predicted_survival"),

  // The ruling of a stranger, which is the only thing that counts.
  verdict: text("verdict"),
  witnessedBy: text("witnessed_by"),
  /**
   * Two ISO-3166 alpha-2 codes, from Vercel's `x-vercel-ip-country`, which is
   * the only geography we are given and the only geography we keep: no IP,
   * no city, no coordinates. `country` is where the biscuit was dunked,
   * `witnessCountry` where it was ruled on, and the pair of them is the one
   * fact that makes the map worth drawing -- a stranger somewhere else
   * deciding whether your biscuit lived.
   *
   * Both nullable on purpose. Locally and on Render the header does not
   * exist, and a dunk with no country is simply a route we cannot draw.
   * `seeded` marks the rows whose countries were dressed for the launch
   * rather than measured, so the map can draw them fainter and say so.
   */
  country: text("country"),
  witnessCountry: text("witness_country"),
  seeded: boolean("seeded").notNull().default(false),
  /**
   * The judge's `dunker` cookie, so a person can be shown what they ruled on.
   *
   * `witnessedBy` is a name somebody typed, which is fine for printing and
   * useless for asking "what have I judged?" -- names are not unique and a
   * person can change theirs between rulings. Rows written before this
   * column existed have it null, and /history says so rather than guessing.
   */
  witnessedById: text("witnessed_by_id"),
  witnessedAt: timestamp("witnessed_at"),
  scored: boolean("scored").notNull().default(false),

  narration: text("narration"),
  status: text("status").notNull(),
  failureReason: text("failure_reason"),

  measurements: integer("measurements").notNull().default(0),
  ledgerWrites: integer("ledger_writes").notNull().default(0),

  createdAt: timestamp("created_at").notNull().defaultNow(),
  settledAt: timestamp("settled_at"),
}, (t) => [
  index("dunks_status_idx").on(t.status),
  index("dunks_created_idx").on(t.createdAt),
  // /history reads both of these by equality, every visit.
  index("dunks_dunker_idx").on(t.dunkerId),
  index("dunks_witness_idx").on(t.witnessedById),
]);

/** What the Assay Panel found. Written in batches of five. */
export const measurements = pgTable("measurements", {
  id: serial("id").primaryKey(),
  dunkId: text("dunk_id").notNull(),
  property: text("property").notNull(),
  value: real("value").notNull(),
  finding: text("finding").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("measurements_dunk_idx").on(t.dunkId)]);

/** Proof that twelve writes became three. */
export const ledgerBatches = pgTable("ledger_batches", {
  id: serial("id").primaryKey(),
  size: integer("size").notNull(),
  dunkIds: text("dunk_ids").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * What each of the twelve stages actually did, and when.
 *
 * Before this the trace on /dunk/[id] *inferred* progress from side-effects —
 * "measurements exist, so the Assay Panel must have run" — which is a guess
 * dressed as a record, and it could not show a duration at all.
 *
 * Written from the ping() helper in the dunk function, which already carries
 * every field. That helper publishes non-durably on purpose, so it re-runs on
 * replay: the write has to be an idempotent upsert on (dunk_id, stage) rather
 * than a plain insert, or a replayed run would duplicate every row.
 */
export const dunkStages = pgTable("dunk_stages", {
  id: serial("id").primaryKey(),
  dunkId: text("dunk_id").notNull(),
  /** 1..12. The contest calls these days; to a dunker they are stages. */
  stage: integer("stage").notNull(),
  primitive: text("primitive").notNull(),
  label: text("label").notNull(),
  detail: text("detail").notNull(),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  /** Filled in by the next stage's ping, so the last stage has none. */
  durationMs: integer("duration_ms"),
}, (t) => [
  uniqueIndex("dunk_stages_dunk_stage_idx").on(t.dunkId, t.stage),
]);

/**
 * Every ruling, including the ones that arrived too late to count.
 *
 * `dunks.verdict` holds the one that won the claim. This holds all of them,
 * so a stranger beaten by half a second is on the record as having looked
 * and formed a view, rather than vanishing. Written by the Registrar, which
 * never touches `dunks.verdict` — one writer per column is the whole point.
 */
export const rulings = pgTable(
  "rulings",
  {
    id: serial("id").primaryKey(),
    dunkId: text("dunk_id").notNull(),
    verdict: text("verdict").notNull(),
    witnessedBy: text("witnessed_by").notNull(),
    /** Whether this one won the claim in Postgres. At most one per dunk. */
    first: boolean("first").notNull(),
    ruledAt: timestamp("ruled_at").notNull().defaultNow(),
  },
  (t) => [
    index("rulings_dunk_idx").on(t.dunkId),
    // The same person cannot be recorded twice for one dunk. Inngest's event
    // id already dedupes a double-click for 24h; this is the durable backstop
    // for a retry landing after that window.
    uniqueIndex("rulings_dunk_by_idx").on(t.dunkId, t.witnessedBy),
  ]
);
