import { Suspense } from "react";
import Link from "next/link";
import { Disclosure } from "@/components/disclosure";
import { Hero } from "@/components/landing/hero";
import { HeroStats, HeroStatsFallback } from "@/components/landing/hero-stats";
import { Morph } from "@/components/landing/morph";
import { World, WorldFallback } from "@/components/landing/world";
import { Reveal } from "@/lib/motion";
import { CountUp } from "@/components/landing/count-up";
import { TwelveRail } from "@/components/landing/twelve-rail";
import { recentDunks, reviewerAccuracy, tally } from "@/db/queries";
import { biscuitById } from "@/lib/washburn";
import { FAQ } from "@/lib/site";

export default function Home() {
  return (
    <main className="pt-14">
      {/* The hero paints without waiting on the ledger. The database is a
          free-tier instance that sleeps, and the headline is the LCP
          element, so the numbers stream into it rather than hold it up. */}
      <Hero
        stats={
          <Suspense fallback={<HeroStatsFallback />}>
            <HeroStats />
          </Suspense>
        }
        world={
          <Suspense fallback={<WorldFallback />}>
            <World />
          </Suspense>
        }
      />

      <HowItWent />

      <Morph />

      <Suspense fallback={<p className="label steeping px-5 py-16">reading the ledger…</p>}>
        <Ledger />
      </Suspense>

      <Questions />
    </main>
  );
}

/**
 * The plain-English explanation, for everybody, with the technical account
 * folded away underneath it for the people who want that instead.
 */
function HowItWent() {
  return (
    <section aria-labelledby="how-heading" className="sheet border-t border-line py-16">
      <div className="wide">
        <p className="label">What actually happens</p>
        <h2 id="how-heading" data-split className="display d-act mt-1 text-act">
          It is a biscuit. We took it seriously.
        </h2>
      </div>

      <div>
        <Reveal className="mt-8 space-y-7" stagger={0.08}>
          {[
            {
              n: "1",
              t: "You dunk",
              d: "You pick the depth and the time. The biscuit is chosen for you, so you do not get to pick a safe one.",
            },
            {
              n: "2",
              t: "It gets measured",
              d: "Twelve separate checks run on your biscuit at once: how porous it is, how hot the tea was, how much soggy overhang it can carry before it snaps.",
            },
            {
              n: "3",
              t: "A stranger rules",
              d: "Someone who has never met you is shown the measurements and decides whether it survived. Then the physics says whether they were right.",
            },
          ].map(({ n, t, d }) => (
            <div
              key={n}
              className="grid grid-cols-[2.5rem_1fr] items-baseline gap-x-4"
            >
              {/* Hanging numeral, as a specification numbers its steps. */}
              <p className="display d-sub text-sub text-tea-bright">{n}</p>
              <div>
                <h3 className="text-lede text-ink">{t}</h3>
                <p className="mt-1 max-w-[56ch] text-muted">{d}</p>
              </div>
            </div>
          ))}
        </Reveal>
      </div>

      <aside className="margin mt-8">
          The survival times are real: they come from the Washburn equation for
          liquid soaking into a porous solid, which is the same physics Len
          Fisher won an Ig Nobel Prize for applying to biscuits in 1999.{" "}
          <Link className="underline-draw text-tea" href="/physics">
            The full derivation is here
          </Link>
          .
        </aside>

        <Disclosure
          className="wide mt-10"
          summary="Show me the machine room"
          hint="For the engineers: all twelve Inngest primitives, with the configuration each one actually runs."
        >
          <p className="text-sm text-muted">
            This whole thing exists because Inngest asked for one gloriously
            overengineered workflow that does something very simple. Every
            primitive below is load-bearing. Remove any one of them and the
            biscuit never gets a verdict.
          </p>
          <TwelveRail />
        </Disclosure>
    </section>
  );
}

/**
 * The casualty rate, in the voice of an institution reporting a bad quarter.
 *
 * Derived from the real counts and nothing else — the percentage is computed
 * here and the sentence around it is chosen by which band it falls in, so the
 * line changes as the ledger does and can never claim something the database
 * does not say. Out of the dunks actually RULED on, not out of every dunk
 * attempted: a biscuit still waiting for a stranger is not a casualty yet.
 */
function toll(survived: number, lost: number): string {
  const ruled = survived + lost;
  if (ruled === 0) return "Nothing has been ruled on yet. The kettle is on.";

  const rate = Math.round((lost / ruled) * 100);
  if (rate === 0) {
    return `All ${ruled} came back. Either this is a careful crowd or the tea has gone cold.`;
  }
  if (rate < 20) {
    return `A loss rate of ${rate}%, which the trade would call within tolerance.`;
  }
  if (rate < 40) {
    return `${rate}% did not come back. Regrettable; not yet a matter for the board.`;
  }
  if (rate < 60) {
    return `${rate}% lost. The Apparatus accepts no responsibility for your technique.`;
  }
  return `${rate}% lost. We are reviewing our procedures. We are not changing them.`;
}

async function Ledger() {
  const [counts, accuracy, recent] = await Promise.all([
    tally(),
    reviewerAccuracy(),
    recentDunks(6),
  ]);

  const pct = (agreed: number, ruled: number) =>
    ruled > 0 ? Math.round((agreed / ruled) * 100) : 0;

  const stats: { label: string; value: number; suffix?: string }[] = [
    { label: "biscuits dunked", value: counts.attempted },
    { label: "came out whole", value: counts.survived },
    { label: "lost to the tea", value: counts.lost },
    {
      label: "strangers who called it right",
      value: pct(accuracy.humanAgreed, accuracy.humanRuled),
      suffix: "%",
    },
  ];

  // The Connoisseur gets its own column or none at all.
  //
  // It rules on every dunk nobody came to look at, so folding it into the
  // figure above would make "strangers" mean "mostly a bot" on any quiet
  // night, and the bot would be grading itself in public under somebody
  // else's name. Shown only once it has actually ruled on something --
  // a 0% that only means "has not happened yet" is worse than silence.
  if (accuracy.botRuled > 0) {
    stats.push({
      label: "the bot called it right",
      value: pct(accuracy.botAgreed, accuracy.botRuled),
      suffix: "%",
    });
  }

  return (
    <section aria-labelledby="ledger-heading" className="sheet rule-double py-16">
      <div className="wide">
        <p className="label">The ledger</p>
        <h2 id="ledger-heading" data-split className="display d-act mt-1 text-act">
          Everything that has ever been dunked here
        </h2>
      </div>

      <div className="wide mt-10">
        {/* The column count follows the number of stats, because the bot's
            column only exists once the bot has ruled on something. The cells
            are opaque over a bg-line parent, so the grid's gaps ARE the
            rules -- which means an orphan in an under-filled last row does
            not read as whitespace, it reads as a solid slab of rule colour.
            An odd one out goes full width on a phone for the same reason. */}
        <Reveal
          className={`grid grid-cols-2 gap-px bg-line ${
            stats.length === 5 ? "md:grid-cols-5" : "md:grid-cols-4"
          }`}
          stagger={0.06}
        >
          {stats.map(({ label, value, suffix }, i) => (
            <div
              key={label}
              className={`bg-void px-5 py-6 ${
                stats.length % 2 === 1 && i === stats.length - 1 ? "max-md:col-span-2" : ""
              }`}
            >
              <p className="label">{label}</p>
              {/* tabular-nums or the column jitters sideways while it counts. */}
              <p className="display tnum d-sub mt-1 text-sub text-tea-bright">
                <CountUp value={value} suffix={suffix ?? ""} />
              </p>
            </div>
          ))}
        </Reveal>

        <p className="mt-4 text-small text-muted">{toll(counts.survived, counts.lost)}</p>

        {/* Events, not totals.
            A round number reads as marketing; a row with a timestamp, a
            duration and a unit reads as a database, because that is what it
            is. Every value here is a real column from a real run. Nothing
            on this page is ever invented, which besides being the decent
            thing is also now a regulated matter. */}
        <h3 className="label mt-10">The last few, as they happened</h3>
        <ul className="mt-3 divide-y divide-line border border-line">
          {recent.length === 0 ? (
            <li className="p-4 text-sm text-muted">
              Nothing has been dunked yet. Somebody has to go first.
            </li>
          ) : (
            recent.map((d) => {
              const ruledIn =
                d.witnessedAt && d.createdAt
                  ? Math.max(0, Math.round((+d.witnessedAt - +d.createdAt) / 1000))
                  : null;
              return (
                <li key={d.id} className="p-3 text-sm">
                  <Link href={`/dunk/${d.id}`} className="group block">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <time
                        dateTime={d.createdAt.toISOString()}
                        className="shrink-0 font-mono text-xs tabular-nums text-muted"
                      >
                        {d.createdAt.toISOString().slice(11, 19)}
                      </time>
                      <span className="underline-draw truncate">
                        {biscuitById(d.biscuitId)?.name ?? d.biscuitId}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-muted">
                        {d.immersionSeconds?.toFixed(1) ?? "–"} s ·{" "}
                        {d.teaTempC.toFixed(0)} °C
                        {d.immersionMm != null ? ` · ${d.immersionMm.toFixed(0)} mm` : ""}
                      </span>
                      <span
                        className={`ml-auto shrink-0 text-xs ${
                          d.verdict === "lost"
                            ? "text-lost"
                            : d.verdict === "survived"
                              ? "text-survived"
                              : "text-muted"
                        }`}
                      >
                        {/* Status is never colour alone. */}
                        {d.verdict === "lost"
                          ? "ruled lost"
                          : d.verdict === "survived"
                            ? "ruled held"
                            : "awaiting a stranger"}
                        {ruledIn !== null ? (
                          <span className="text-muted"> in {ruledIn}s</span>
                        ) : null}
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })
          )}
        </ul>
      </div>

      <p className="wide mt-7 text-muted">
        Seen a biscuit you have an opinion about?{" "}
        <Link className="underline-draw text-tea" href="/witness">
          Rule on a stranger&apos;s dunk →
        </Link>
      </p>
    </section>
  );
}

/**
 * The same questions carried in the FAQPage JSON-LD, rendered as prose.
 * An answer engine will quote text it can see long before it trusts a schema
 * blob, so both exist and say the same thing.
 */
function Questions() {
  return (
    <section aria-labelledby="faq-heading" className="sheet rule-double py-16">
      <div className="wide">
        <p className="label">Asked often</p>
        <h2 id="faq-heading" data-split className="display d-act mt-1 text-act">
          Questions about dunking
        </h2>
      </div>

      <div>
        <dl className="mt-8">
          {FAQ.map(({ q, a }, i) => (
            <div
              key={q}
              className="rule-dotted grid grid-cols-[2.5rem_1fr] gap-x-4 py-6 first:pt-8"
            >
              <span className="fig pt-1.5">{String(i + 1).padStart(2, "0")}</span>
              <div>
              <dt className="display d-sub text-lede text-tea">{q}</dt>
              <dd className="mt-2 text-muted">{a}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
