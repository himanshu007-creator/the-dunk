import { Suspense } from "react";
import Link from "next/link";
import { Disclosure } from "@/components/disclosure";
import { Hero } from "@/components/landing/hero";
import { Morph } from "@/components/landing/morph";
import { Reveal } from "@/lib/motion";
import { CountUp } from "@/components/landing/count-up";
import { TwelveRail } from "@/components/landing/twelve-rail";
import { recentDunks, reviewerAccuracy, tally } from "@/db/queries";
import { biscuitById } from "@/lib/washburn";
import { FAQ } from "@/lib/site";

export default function Home() {
  return (
    <main className="pt-14">
      <Hero />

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
    <section aria-labelledby="how-heading" className="border-t border-line px-5 py-16">
      <div className="mx-auto max-w-3xl">
        <p className="label">What actually happens</p>
        <h2 id="how-heading" className="display mt-2 text-act">
          It is a biscuit. We took it seriously.
        </h2>

        <Reveal className="mt-6 grid gap-5 sm:grid-cols-3">
          {[
            {
              n: "1",
              t: "You dunk",
              d: "You pick the depth and the time. The biscuit is chosen for you — you do not get to pick a safe one.",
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
            <div key={n}>
              <p className="display text-3xl text-tea">{n}</p>
              <h3 className="mt-1 text-base text-ink">{t}</h3>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </div>
          ))}
        </Reveal>

        <p className="mt-8 text-sm text-muted">
          The survival times are real: they come from the Washburn equation for
          liquid soaking into a porous solid, which is the same physics Len
          Fisher won an Ig Nobel Prize for applying to biscuits in 1999.{" "}
          <Link className="underline-draw text-tea" href="/physics">
            The full derivation is here
          </Link>
          .
        </p>

        <Disclosure
          className="mt-10"
          summary="Show me the machine room"
          hint="For the engineers: all twelve Inngest primitives, with the configuration each one actually runs."
        >
          <p className="text-sm text-muted">
            This whole thing exists because Inngest asked for one gloriously
            overengineered workflow that does something very simple. Every
            primitive below is load-bearing — remove any one of them and the
            biscuit never gets a verdict.
          </p>
          <TwelveRail />
        </Disclosure>
      </div>
    </section>
  );
}

async function Ledger() {
  const [counts, accuracy, recent] = await Promise.all([
    tally(),
    reviewerAccuracy(),
    recentDunks(6),
  ]);

  const correct =
    accuracy.ruled > 0 ? Math.round((accuracy.agreed / accuracy.ruled) * 100) : 0;

  const stats: { label: string; value: number; suffix?: string }[] = [
    { label: "biscuits dunked", value: counts.attempted },
    { label: "biscuits lost", value: counts.lost },
    { label: "strangers consulted", value: accuracy.ruled },
    { label: "strangers who were right", value: correct, suffix: "%" },
  ];

  return (
    <section aria-labelledby="ledger-heading" className="border-t border-line px-5 py-16">
      <div className="mx-auto max-w-3xl">
        <p className="label">The ledger</p>
        <h2 id="ledger-heading" className="display mt-2 text-act">
          Everything that has ever been dunked here
        </h2>

        <Reveal className="mt-8 grid grid-cols-2 gap-px bg-line md:grid-cols-4" stagger={0.06}>
          {stats.map(({ label, value, suffix }) => (
            <div key={label} className="bg-void p-5">
              <p className="label">{label}</p>
              <p className="display mt-1 text-3xl text-tea">
                <CountUp value={value} suffix={suffix ?? ""} />
              </p>
            </div>
          ))}
        </Reveal>

        {/* Events, not totals.
            A round number reads as marketing; a row with a timestamp, a
            duration and a unit reads as a database, because that is what it
            is. Every value here is a real column from a real run — nothing
            on this page is ever invented, which besides being the decent
            thing is also now a regulated matter. */}
        <h3 className="label mt-10">The last few, as they happened</h3>
        <ul className="mt-3 divide-y divide-line border border-line">
          {recent.length === 0 ? (
            <li className="p-4 text-sm text-muted">Nothing has been dunked yet.</li>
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
                        {d.immersionSeconds?.toFixed(1) ?? "—"} s ·{" "}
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
                          ? "✕ ruled lost"
                          : d.verdict === "survived"
                            ? "✓ ruled held"
                            : "· awaiting a stranger"}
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

        <p className="mt-6 text-sm text-muted">
          Seen a biscuit you have an opinion about?{" "}
          <Link className="underline-draw text-tea" href="/witness">
            Rule on a stranger&apos;s dunk →
          </Link>
        </p>
      </div>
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
    <section aria-labelledby="faq-heading" className="border-t border-line px-5 py-16">
      <div className="mx-auto max-w-3xl">
        <p className="label">Asked often</p>
        <h2 id="faq-heading" className="display mt-2 text-act">
          Questions about dunking
        </h2>

        <dl className="mt-8 space-y-8">
          {FAQ.map(({ q, a }) => (
            <div key={q}>
              <dt className="display text-xl text-tea">{q}</dt>
              <dd className="mt-2 text-sm leading-relaxed text-muted">{a}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
