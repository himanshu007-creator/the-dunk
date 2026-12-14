import { and, count, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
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

/** Dunks withdrawn from the tea and waiting for a stranger to rule. */
export async function awaitingWitness(limit = 12) {
  return db
    .select()
    .from(dunks)
    .where(and(eq(dunks.status, "awaiting-witness"), isNull(dunks.verdict)))
    .orderBy(desc(dunks.createdAt))
    .limit(limit);
}

/** The memorial. Only the lost. */
export async function fallen(limit = 50) {
  return db
    .select()
    .from(dunks)
    .where(eq(dunks.verdict, "lost"))
    .orderBy(desc(dunks.settledAt))
    .limit(limit);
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
