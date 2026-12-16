import { and, count, desc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { dunks, measurements } from "@/db/schema";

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
export async function awaitingWitness(limit = 12) {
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
    })
    .from(dunks)
    .where(and(eq(dunks.status, "awaiting-witness"), isNull(dunks.verdict)))
    .orderBy(desc(dunks.createdAt))
    .limit(limit);
}

/** One query for the whole queue's evidence, rather than one per dunk. */
export async function findingsForMany(dunkIds: string[]) {
  if (dunkIds.length === 0) return new Map<string, Finding[]>();
  const rows = await db
    .select()
    .from(measurements)
    .where(inArray(measurements.dunkId, dunkIds))
    .orderBy(measurements.id);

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
export async function reviewerAccuracy() {
  const [row] = await db
    .select({
      ruled: count(),
      agreed: sql<number>`count(*) filter (
        where (${dunks.verdict} = 'survived') = ${dunks.predictedSurvival}
      )`.mapWith(Number),
    })
    .from(dunks)
    .where(and(inArray(dunks.verdict, ["survived", "lost"]), isNotNull(dunks.predictedSurvival)));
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
