import { CountUp } from "@/components/landing/count-up";
import { reviewerAccuracy, tally } from "@/db/queries";

/**
 * The ledger, in one line, under the two doors.
 *
 * The full ledger is four screens down, which is four screens too far to do
 * the one job a number can do in a hero: show that other people have already
 * been here and that some of their biscuits did not come back. Three figures
 * is the whole of it -- how many went in, how many were lost, and how often a
 * stranger read it correctly.
 *
 * It is a server component passed into a client hero through a Suspense
 * boundary, so the headline and the two doors paint immediately and the
 * numbers stream in behind them. The hero must never wait on Postgres: it is
 * the LCP element, and the database is a free-tier instance that sleeps.
 */
export async function HeroStats() {
  const [counts, accuracy] = await Promise.all([tally(), reviewerAccuracy()]);

  // Nothing has been dunked yet. A row of zeroes is worse than silence: it
  // reads as a broken site rather than a new one.
  if (counts.attempted === 0) return null;

  const stats: { value: number; suffix?: string; label: string }[] = [
    { value: counts.attempted, label: "biscuits dunked" },
    { value: counts.lost, label: "lost to the tea" },
  ];

  // Only once somebody has actually ruled. Until then the percentage is a
  // statement about an empty set.
  if (accuracy.humanRuled > 0) {
    stats.push({
      value: Math.round((accuracy.humanAgreed / accuracy.humanRuled) * 100),
      suffix: "%",
      label: "strangers right",
    });
  }

  return <HeroStatsRow stats={stats} />;
}

/** Shared with the fallback, so the strip reserves its own height. */
function HeroStatsRow({
  stats,
  placeholder = false,
}: {
  stats: { value: number; suffix?: string; label: string }[];
  placeholder?: boolean;
}) {
  return (
    <dl
      className="mt-7 flex flex-wrap items-baseline gap-x-8 gap-y-4 border-t border-line pt-5 sm:gap-x-10"
      aria-busy={placeholder || undefined}
    >
      {stats.map(({ value, suffix, label }) => (
        // Each pair is its own flow root so a long label wraps under its own
        // number instead of dragging the next statistic down with it.
        //
        // col-reverse, not two elements in the order they appear: inside a
        // <dl> the term has to come before its description in the markup, and
        // the number is the description. This keeps the HTML valid and the
        // screen-reader order natural ("biscuits dunked, 34") while putting
        // the figure on top, where the eye wants it.
        <div key={label} className="flex flex-col-reverse">
          {/* Three statistics, one row, at every width -- but which thing
              gives way changes with the space. Wide enough and each label
              holds a single line. Below lg the left column is sharing the
              row with a 22rem figure, so the labels take two lines rather
              than letting a whole statistic drop to a second row: ragged
              labels read as deliberate, an orphaned third stat does not. */}
          <dt className="label mt-2 block max-w-[9ch] leading-[1.3] lg:max-w-none lg:whitespace-nowrap">
            {label}
          </dt>
          <dd className="display tnum text-[1.6rem] leading-none text-tea-bright sm:text-3xl">
            {placeholder ? (
              <span className="text-muted/40">&mdash;</span>
            ) : (
              <CountUp value={value} suffix={suffix ?? ""} />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * What stands there while the ledger is read. Same markup, same height, so
 * the two doors above it never move once the numbers arrive.
 */
export function HeroStatsFallback() {
  return (
    <HeroStatsRow
      placeholder
      stats={[
        { value: 0, label: "biscuits dunked" },
        { value: 0, label: "lost to the tea" },
        { value: 0, label: "strangers right" },
      ]}
    />
  );
}
