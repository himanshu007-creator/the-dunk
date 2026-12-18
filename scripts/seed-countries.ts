/**
 * Dress the map for launch.
 *
 * Run once, by hand, never imported by the app:
 *
 *     set -a && . ./.env.local && set +a && npx tsx scripts/seed-countries.ts
 *
 * Every row it touches is marked `seeded = true`, and that mark is load
 * bearing: `worldRoutes` reports it, the arcs draw fainter for it, and the
 * caption under Fig. 2 says so in words. A visitor cannot tell a dressed map
 * from a measured one by looking, and the counters beside it in the hero are
 * real, so the page says which is which rather than letting the two borrow
 * each other's credibility.
 *
 * Real arrivals overwrite nothing: this only fills rows whose country is
 * still null, and `bool_and(seeded)` means one genuine dunk on a route is
 * enough to light it permanently.
 */

import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "../src/db";
import { dunks } from "../src/db/schema";

/**
 * The mix is not invented: it is this site's actual visitor split from
 * Vercel Analytics -- India 93%, United States 5%, Sweden 2%. Seeding to the
 * real ratio means the shape of the map is true even while the individual
 * rows are not.
 */
const MIX: ReadonlyArray<readonly [string, number]> = [
  ["IN", 93],
  ["US", 5],
  ["SE", 2],
];

/**
 * And a long tail, so the arcs cross oceans instead of piling up on one
 * subcontinent. Twenty-odd rows spread over places that make the map read as
 * a world rather than a pin.
 */
const TAIL = [
  "GB", "GB", "GB", "AU", "AU", "AU", "PK", "PK", "PK",
  "KP", "JP", "JP", "BR", "BR", "DE", "DE", "ZA", "CA",
  "SG", "NL", "AE", "NZ",
] as const;

/** Who ruled on it. Judges skew to the same places dunkers come from. */
const JUDGES = [
  "IN", "IN", "IN", "IN", "IN", "IN", "US", "US", "GB",
  "SE", "AU", "DE", "JP", "BR", "PK", "CA", "ZA", "SG",
] as const;

/** Deterministic, so re-running cannot reshuffle a map someone has seen. */
function pick<T>(list: readonly T[], n: number): T {
  return list[n % list.length]!;
}

function weighted(n: number): string {
  const total = MIX.reduce((sum, [, w]) => sum + w, 0);
  let at = n % total;
  for (const [code, w] of MIX) {
    if (at < w) return code;
    at -= w;
  }
  return MIX[0]![0];
}

async function main() {
  const rows = await db
    .select({ id: dunks.id, verdict: dunks.verdict })
    .from(dunks)
    .where(isNull(dunks.country))
    .orderBy(dunks.createdAt);

  if (rows.length === 0) {
    console.log("Nothing to seed: every row already has a country.");
    return;
  }

  console.log(`Seeding ${rows.length} rows with no country.`);

  let dressed = 0;
  for (const [i, row] of rows.entries()) {
    // The tail is spread through the list rather than clumped at one end, so
    // "most recent routes" is not twenty-two consecutive foreign ones.
    const country = i % 9 === 4 ? pick(TAIL, i) : weighted(i);

    // Only a judged dunk can be a route, and an unjudged one has no second
    // end to draw to. Leave those half-filled rather than inventing a ruling.
    const witnessCountry = row.verdict ? pick(JUDGES, i * 7 + 3) : null;

    await db
      .update(dunks)
      .set({ country, witnessCountry, seeded: true })
      .where(and(eq(dunks.id, row.id), isNull(dunks.country)));
    dressed++;
  }

  const [after] = await db
    .select({
      countries: sql<number>`count(distinct ${dunks.country})`,
      routes: sql<number>`count(distinct (${dunks.country}, ${dunks.witnessCountry}))`,
      seeded: sql<number>`count(*) filter (where ${dunks.seeded})`,
    })
    .from(dunks);

  console.log(
    `Done. ${dressed} rows dressed. ` +
      `${after?.countries} countries, ${after?.routes} routes, ${after?.seeded} marked seeded.`
  );
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  }
);
