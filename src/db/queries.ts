import { and, count, desc, eq, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { dunkStages, dunks, measurements } from "@/db/schema";
import { CONNOISSEUR } from "@/lib/connoisseur";

/** Counters everybody on the site can see. */
export async function tally() {
  const [row] = await db
    .select({
      attempted: count(),
      lost: sql<number>`count(*) filter (where ${dunks.verdict} = 'lost')`.mapWith(Number),
      survived: sql<number>`count(*) filter (where ${dunks.verdict} = 'survived')`.mapWith(Number),
      measurements: sql<number>`coalesce(sum(${dunks.measurements}), 0)`.mapWith(Number),
      ledgerWrites: sql<number>`coalesce(sum(${dunks.ledgerWrites}), 0)`.mapWith(Number),
    })
    .from(dunks);
  return row;
}

export async function recentDunks(limit = 8) {
  return db.select().from(dunks).orderBy(desc(dunks.createdAt)).limit(limit);
}

export async function oneDunk(id: string) {
  const [row] = await db.select().from(dunks).where(eq(dunks.id, id)).limit(1);
  return row;
}

export async function findingsFor(dunkId: string) {
  return db
    .select()
    .from(measurements)
    .where(eq(measurements.dunkId, dunkId))
    .orderBy(measurements.id);
}

/**
 * Dunks withdrawn from the tea and waiting for a stranger to rule.
 *
 * Deliberately does NOT select soakedMm, criticalMm, safeSeconds or
 * predictedSurvival. Soaked against critical answers the question by
 * arithmetic, and a reviewer who can do arithmetic is never wrong — which
 * would make the whole reveal pointless. They rule on the panel findings.
 */
/**
 * The bench, minus your own biscuits.
 *
 * `notThisDunker` is the `dunker` cookie, which is the same identity the row
 * was written under, so a dunk never reaches the bench of the browser that
 * sent it. It is excluded in SQL rather than filtered after the fact: the
 * deck refreshes every six seconds, and anything removed on the client comes
 * straight back on the next poll.
 */
export async function awaitingWitness(limit = 12, notThisDunker?: string) {
  return db
    .select({
      id: dunks.id,
      biscuitId: dunks.biscuitId,
      teaTempC: dunks.teaTempC,
      doctrine: dunks.doctrine,
      immersionSeconds: dunks.immersionSeconds,
      measurements: dunks.measurements,
      ledgerWrites: dunks.ledgerWrites,
      createdAt: dunks.createdAt,

      // Enough to replay the dunk as the dunker saw it: their cup, their
      // biscuit, their depth, their clock. None of it reveals the outcome —
      // how deep and how long are the evidence, not the verdict — and the
      // physics (soakedMm, criticalMm, predictedSurvival) is still withheld.
      cupColor: dunks.cupColor,
      cupText: dunks.cupText,
      immersionMm: dunks.immersionMm,
      requestedDepthMm: dunks.requestedDepthMm,

      // Whose biscuit it is. Safe to show for the same reason the cup is:
      // a name says nothing about whether it held. It is also the half of
      // the introduction that was missing -- the dunker already learns who
      // ruled on theirs, and until now the ruler learned nothing at all.
      dunkerId: dunks.dunkerId,
      dunkerName: dunks.dunkerName,
    })
    .from(dunks)
    .where(
      and(
        eq(dunks.status, "awaiting-witness"),
        isNull(dunks.verdict),
        notThisDunker ? ne(dunks.dunkerId, notThisDunker) : undefined
      )
    )
    .orderBy(desc(dunks.createdAt))
    .limit(limit);
}

/** One query for the whole queue's evidence, rather than one per dunk. */
/**
 * The property that hands the reviewer the answer.
 *
 * `moisture-ingress` reports "Predicted survivable immersion 1.46 s", and the
 * card header already says the biscuit was held 2.7 s. Those two numbers
 * together are not evidence, they are the verdict, and a bench where you
 * cannot be wrong is a form rather than a game. It stays on the dunker's own
 * result page, where it has consequence.
 */
const WITHHELD_FROM_THE_BENCH = "moisture-ingress";

export async function findingsForMany(dunkIds: string[]) {
  if (dunkIds.length === 0) return new Map<string, Finding[]>();
  const rows = (
    await db
      .select()
      .from(measurements)
      .where(inArray(measurements.dunkId, dunkIds))
      .orderBy(measurements.id)
  ).filter((r) => r.property !== WITHHELD_FROM_THE_BENCH);

  const byDunk = new Map<string, Finding[]>();
  for (const row of rows) {
    const list = byDunk.get(row.dunkId);
    if (list) list.push(row);
    else byDunk.set(row.dunkId, [row]);
  }
  return byDunk;
}

export type Finding = typeof measurements.$inferSelect;

/** The memorial. Only the lost. */
export async function fallen(limit = 50) {
  return db
    .select()
    .from(dunks)
    .where(eq(dunks.verdict, "lost"))
    .orderBy(desc(dunks.settledAt))
    .limit(limit);
}

/**
 * How often a stranger agrees with the physics.
 *
 * The reviewer never sees soaked-against-critical, only the twelve panel
 * findings, so disagreement is a real possibility and worth counting.
 */
/**
 * How often a judge agreed with the physics, counted separately for people
 * and for the Connoisseur.
 *
 * Blending them would quietly launder the bot's record into the strangers'
 * figure. The bot rules on every dunk nobody came to look at, so on a quiet
 * night it would BE the number, and "strangers who called it right" would
 * be mostly a machine marking its own homework.
 *
 * One pass, two cohorts, so the two can never drift apart or disagree about
 * which dunks counted.
 */
export async function reviewerAccuracy() {
  const agreed = (who: "human" | "bot") => {
    const isBot = sql`${dunks.witnessedBy} = ${CONNOISSEUR}`;
    const mine = who === "bot" ? isBot : sql`not ${isBot}`;
    return {
      ruled: sql<number>`count(*) filter (where ${mine})`.mapWith(Number),
      agreed: sql<number>`count(*) filter (
        where ${mine} and (${dunks.verdict} = 'survived') = ${dunks.predictedSurvival}
      )`.mapWith(Number),
    };
  };

  const [row] = await db
    .select({
      ruled: count(),
      agreed: sql<number>`count(*) filter (
        where (${dunks.verdict} = 'survived') = ${dunks.predictedSurvival}
      )`.mapWith(Number),
      humanRuled: agreed("human").ruled,
      humanAgreed: agreed("human").agreed,
      botRuled: agreed("bot").ruled,
      botAgreed: agreed("bot").agreed,
    })
    .from(dunks)
    .where(
      and(
        inArray(dunks.verdict, ["survived", "lost"]),
        isNotNull(dunks.predictedSurvival),
        isNotNull(dunks.witnessedBy)
      )
    );
  return row;
}

/** Day 12 rendered: survival per doctrine, from human verdicts only. */
export async function doctrineRates() {
  return db
    .select({
      doctrine: dunks.doctrine,
      ruled: count(),
      survived: sql<number>`count(*) filter (where ${dunks.verdict} = 'survived')`.mapWith(Number),
      scored: sql<number>`count(*) filter (where ${dunks.scored})`.mapWith(Number),
    })
    .from(dunks)
    .where(and(inArray(dunks.verdict, ["survived", "lost"]), or(eq(dunks.doctrine, "fisher"), eq(dunks.doctrine, "plunge"))))
    .groupBy(dunks.doctrine);
}


/**
 * Record that a stage happened, and close off the one before it.
 *
 * Upsert, not insert: ping() publishes non-durably, so a replayed run calls
 * this again for stages it has already recorded. On conflict we keep the
 * original startedAt — the first time a stage ran is the true time — and only
 * refresh the detail, which may have been recomputed.
 *
 * Never throws. A dropped stage row must not cost a biscuit, which is the
 * same contract ping() itself has.
 */
export type StageRow = {
  dunkId: string;
  stage: number;
  primitive: string;
  label: string;
  detail: string;
};

/**
 * One in-flight write per dunk, so stages land in the order they fired.
 *
 * The caller does not await us — a stage row must never hold up a biscuit —
 * which means two pings can otherwise race, and the second can try to close
 * a stage the first has not inserted yet. Chaining per dunk removes that
 * without serialising unrelated dunks against each other.
 */
const inFlight = new Map<string, Promise<void>>();

export function recordStage(row: StageRow): Promise<void> {
  const next = (inFlight.get(row.dunkId) ?? Promise.resolve())
    .then(() => writeStage(row))
    .catch(() => undefined);
  inFlight.set(row.dunkId, next);
  // Drop the entry once it is the last one, so a long-lived worker does not
  // accumulate a promise per dunk it has ever seen.
  void next.then(() => {
    if (inFlight.get(row.dunkId) === next) inFlight.delete(row.dunkId);
  });
  return next;
}

async function writeStage(row: StageRow) {
  try {
    const at = new Date();
    await db
      .insert(dunkStages)
      .values({ ...row, startedAt: at })
      .onConflictDoUpdate({
        target: [dunkStages.dunkId, dunkStages.stage],
        set: { detail: row.detail },
      });

    // Close whichever stage was running until now.
    //
    // Not "stage - 1": the twelve do not fire in numeric order. The real
    // sequence is 2, 1, 3, 9, 4, 11, 12, 5, 7, 4, 12 — the day numbers are
    // the contest's, not a running order — so the stage that just ended is
    // the most recently *started* one that is still open, by time. Several
    // stages also ping twice, which is why this one is excluded by number
    // rather than by row.
    //
    // Only ever set once, so a replay cannot stretch a duration that was
    // already measured.
    await db.execute(sql`
      update ${dunkStages}
         set duration_ms = greatest(0, extract(epoch from (
               ${at.toISOString()}::timestamptz - started_at)) * 1000)::int
       where id = (
         select id from ${dunkStages}
          where dunk_id = ${row.dunkId}
            and duration_ms is null
            and stage <> ${row.stage}
          order by started_at desc
          limit 1
       )
    `);
  } catch {
    // Deliberately swallowed. See above.
  }
}

/** Every stage this dunk has actually reached, in order. */
export async function stagesFor(dunkId: string) {
  return db
    .select()
    .from(dunkStages)
    .where(eq(dunkStages.dunkId, dunkId))
    .orderBy(dunkStages.stage);
}

/* -------------------------------------------------------------------------
 * The pulse.
 *
 * /dunk/[id] used to stay current by calling router.refresh() on a timer.
 * That works, and it costs far more than it looks: router.refresh()
 * invalidates the WHOLE Router Cache, so every two seconds it threw away
 * every prefetched link on the page and they all fetched themselves again.
 * Measured on a stuck dunk, that was 23-25 requests per ten seconds for a
 * run that had been dead for hours -- and when one of those landed on top of
 * a navigation the dunker had just started, the navigation died with
 * "Failed to fetch RSC payload ... Falling back to browser navigation" and
 * took 4.6 seconds instead of 250 milliseconds.
 *
 * So the page polls this instead: one short string, over plain fetch, which
 * the Router Cache knows nothing about. router.refresh() is called only when
 * the string changes, which across a whole run is about four times rather
 * than a hundred and twenty.
 *
 * Everything that can visibly change on that page is in the signature. The
 * two counts are scalar subqueries on indexed columns rather than joins,
 * because this runs every couple of seconds and renders nothing.
 * ---------------------------------------------------------------------- */

export type Pulse = {
  status: string;
  verdict: string | null;
  stages: number;
  findings: number;
  narrated: boolean;
};

export async function pulseOf(dunkId: string): Promise<Pulse | undefined> {
  const [row] = await db
    .select({
      status: dunks.status,
      verdict: dunks.verdict,
      // Written out rather than interpolated: inside a correlated subquery
      // drizzle emits `${dunkStages.dunkId}` as a bare "dunk_id", which is
      // ambiguous against the outer dunks row and the query simply fails.
      // Same trade writeStage() already makes a few lines down.
      stages: sql<number>`(
        select count(*) from dunk_stages where dunk_stages.dunk_id = dunks.id
      )`.mapWith(Number),
      findings: sql<number>`(
        select count(*) from measurements where measurements.dunk_id = dunks.id
      )`.mapWith(Number),
      narrated: sql<boolean>`dunks.narration is not null`.mapWith(Boolean),
    })
    .from(dunks)
    .where(eq(dunks.id, dunkId))
    .limit(1);
  return row;
}

/**
 * One formatter, used by the page that renders the signature and by the
 * route that serves it, so the two can never disagree about what counts as
 * a change. A page comparing a differently-built string would refresh on
 * every single poll, which is the bug this whole mechanism removes.
 */
export const pulseSignature = (p: Pulse | undefined | null) =>
  p ? `${p.status}|${p.verdict ?? ""}|${p.stages}|${p.findings}|${p.narrated ? 1 : 0}` : "";

/**
 * What one person has done, on both sides of the bench.
 *
 * Four numbers, and "saved" is the one worth defining: a biscuit that came
 * out of the tea intact. For a dunker that is their own biscuits; for a
 * judge it is the ones they ruled had held. Same word, same meaning, two
 * vantage points.
 */
export type Standing = {
  /** Biscuits they sent in. */
  dunked: number;
  /** Of those, the ones that survived. */
  saved: number;
  /** Biscuits they ruled on. */
  judged: number;
  /** Of those, the ones where they and the physics agreed. */
  rightly: number;
};

export const EMPTY_STANDING: Standing = { dunked: 0, saved: 0, judged: 0, rightly: 0 };

/**
 * Standings for a whole page of people, in two queries rather than 4n.
 *
 * The bench shows twelve cards at once and the result page shows a judge;
 * looking each one up on its own would be forty-eight round-trips to Neon
 * for a hover card nobody may open. Same shape as findingsForMany: hand it
 * the set, get back a map.
 *
 * Identity is deliberately two-headed. A dunker is a cookie, which is
 * stable and anonymous. A judge was only ever a typed name until
 * `witnessedById` existed, so the 114 rulings that predate it can be found
 * by name alone -- and a name is not unique. Rows are matched by id where
 * there is one and by name where there is not, which is the most honest
 * thing available and still a guess for two strangers who picked the same
 * name. The pages that show these numbers say so.
 */
export async function standings(
  people: { key: string; dunkerId?: string | null; name?: string | null }[]
): Promise<Map<string, Standing>> {
  const out = new Map<string, Standing>();
  if (people.length === 0) return out;

  const ids = [...new Set(people.map((p) => p.dunkerId).filter((x): x is string => Boolean(x)))];
  const names = [...new Set(people.map((p) => p.name).filter((x): x is string => Boolean(x)))];

  const survived = sql<number>`count(*) filter (where ${dunks.verdict} = 'survived')`.mapWith(Number);
  const agreed = sql<number>`count(*) filter (
    where (${dunks.verdict} = 'survived') = ${dunks.predictedSurvival}
  )`.mapWith(Number);

  const [dunkedRows, judgedRows] = await Promise.all([
    ids.length === 0
      ? []
      : db
          .select({ k: dunks.dunkerId, n: count(), saved: survived })
          .from(dunks)
          .where(inArray(dunks.dunkerId, ids))
          .groupBy(dunks.dunkerId),
    ids.length === 0 && names.length === 0
      ? []
      : db
          .select({ byId: dunks.witnessedById, byName: dunks.witnessedBy, n: count(), rightly: agreed })
          .from(dunks)
          .where(
            or(
              ids.length > 0 ? inArray(dunks.witnessedById, ids) : undefined,
              names.length > 0 ? inArray(dunks.witnessedBy, names) : undefined
            )
          )
          .groupBy(dunks.witnessedById, dunks.witnessedBy),
  ]);

  const dunkedBy = new Map(dunkedRows.map((r) => [r.k, r]));

  for (const p of people) {
    const mine = p.dunkerId ? dunkedBy.get(p.dunkerId) : undefined;

    // Grouped by (id, name), so one person can arrive as several rows: a
    // judge who ruled before the id column existed and again after it has
    // one row with an id and one without. Prefer the id, fall back to the
    // name, and never count a row twice.
    let judged = 0;
    let rightly = 0;
    for (const r of judgedRows) {
      const isMine = r.byId
        ? r.byId === p.dunkerId
        : Boolean(p.name) && r.byName === p.name;
      if (!isMine) continue;
      judged += r.n;
      rightly += r.rightly;
    }

    out.set(p.key, {
      dunked: mine?.n ?? 0,
      saved: mine?.saved ?? 0,
      judged,
      rightly,
    });
  }

  return out;
}

/** Everything this browser has sent in, newest first. */
export async function myDunks(dunkerId: string, limit = 60) {
  return db
    .select({
      id: dunks.id,
      biscuitId: dunks.biscuitId,
      teaTempC: dunks.teaTempC,
      immersionSeconds: dunks.immersionSeconds,
      status: dunks.status,
      verdict: dunks.verdict,
      witnessedBy: dunks.witnessedBy,
      predictedSurvival: dunks.predictedSurvival,
      createdAt: dunks.createdAt,
    })
    .from(dunks)
    .where(eq(dunks.dunkerId, dunkerId))
    .orderBy(desc(dunks.createdAt))
    .limit(limit);
}

/**
 * Everything this browser has ruled on, newest first.
 *
 * By id, and by name for the rulings that predate the id column. The name
 * arm is why this takes one: it cannot be read from a cookie.
 */
export async function myJudgements(dunkerId: string, name: string | null, limit = 60) {
  return db
    .select({
      id: dunks.id,
      biscuitId: dunks.biscuitId,
      teaTempC: dunks.teaTempC,
      verdict: dunks.verdict,
      dunkerName: dunks.dunkerName,
      predictedSurvival: dunks.predictedSurvival,
      witnessedAt: dunks.witnessedAt,
      /** True where we know it was this browser, rather than this name. */
      certain: sql<boolean>`${dunks.witnessedById} is not null`.mapWith(Boolean),
    })
    .from(dunks)
    .where(
      or(
        eq(dunks.witnessedById, dunkerId),
        name ? and(isNull(dunks.witnessedById), eq(dunks.witnessedBy, name)) : undefined
      )
    )
    .orderBy(desc(dunks.witnessedAt))
    .limit(limit);
}

/**
 * The routes on the map: a biscuit dunked in one country, ruled on in
 * another.
 *
 * Only judged dunks with BOTH ends recorded can be drawn, which is why this
 * filters on three columns rather than reading every row and discarding in
 * JS -- most rows will never qualify, and the ones that do are the whole
 * point. Same-country pairs are kept: a dunk judged in the country it was
 * dunked in is still true, it just draws as a short hop rather than an arc
 * across an ocean.
 *
 * De-duplicated by country pair in SQL. Forty identical India-to-India
 * routes is one fact drawn forty times, and forty overlapping arcs on a
 * 79-unit-wide map is a smudge.
 */
export async function worldRoutes(limit = 28) {
  return db
    .select({
      from: dunks.country,
      to: dunks.witnessCountry,
      // A pair counts as live if ANY dunk on it was really measured. One
      // genuine arrival is enough to stop calling the route dressed.
      seeded: sql<boolean>`bool_and(${dunks.seeded})`,
      trips: count(),
      latest: sql<Date>`max(${dunks.witnessedAt})`,
    })
    .from(dunks)
    .where(
      and(
        isNotNull(dunks.country),
        isNotNull(dunks.witnessCountry),
        isNotNull(dunks.verdict)
      )
    )
    .groupBy(dunks.country, dunks.witnessCountry)
    .orderBy(sql`max(${dunks.witnessedAt}) desc`)
    .limit(limit);
}

/** The caption's numbers: how many places, and how much of it is real. */
export async function worldTally() {
  const [row] = await db
    .select({
      countries: sql<number>`count(distinct ${dunks.country})`,
      routes: sql<number>`count(distinct (${dunks.country}, ${dunks.witnessCountry}))`,
      live: sql<number>`count(*) filter (where not ${dunks.seeded})`,
    })
    .from(dunks)
    .where(and(isNotNull(dunks.country), isNotNull(dunks.verdict)));

  return row ?? { countries: 0, routes: 0, live: 0 };
}

/**
 * Who is in each country, split by what they did there.
 *
 * Counted as PEOPLE, not dunks: `count(distinct dunker_id)`, so one
 * enthusiast with forty biscuits is one dunker. Somebody who has both dunked
 * and judged is deliberately counted in both columns -- they genuinely did
 * both things, and picking a "primary role" for them would be inventing a
 * fact to keep a sum tidy. It does mean dunkers + judges can exceed the
 * number of distinct humans, which is correct and is why the tooltip never
 * adds them together.
 *
 * Two passes over the same table unioned, because the two roles live in two
 * different columns of the same row: a dunk is filed under the dunker's
 * country and ruled on from the judge's.
 */
export async function countryStats() {
  const rows = await db.execute<{
    code: string;
    dunkers: number;
    judges: number;
    dunks: number;
    seeded: boolean;
  }>(sql`
    select
      code,
      sum(dunkers)::int  as dunkers,
      sum(judges)::int   as judges,
      sum(dunks)::int    as dunks,
      bool_and(seeded)   as seeded
    from (
      select
        ${dunks.country} as code,
        count(distinct ${dunks.dunkerId}) as dunkers,
        0 as judges,
        count(*) as dunks,
        bool_and(${dunks.seeded}) as seeded
      from ${dunks}
      where ${dunks.country} is not null
      group by ${dunks.country}

      union all

      select
        ${dunks.witnessCountry} as code,
        0 as dunkers,
        count(distinct ${dunks.witnessedById}) as judges,
        0 as dunks,
        bool_and(${dunks.seeded}) as seeded
      from ${dunks}
      where ${dunks.witnessCountry} is not null
      group by ${dunks.witnessCountry}
    ) both_roles
    group by code
    order by sum(dunks) desc, sum(judges) desc
  `);

  return (Array.isArray(rows) ? rows : (rows as { rows?: unknown[] }).rows ?? []) as {
    code: string; dunkers: number; judges: number; dunks: number; seeded: boolean;
  }[];
}
