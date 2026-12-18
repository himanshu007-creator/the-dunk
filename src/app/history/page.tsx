import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { HealName } from "./heal";
import { StandingGrid } from "@/components/who";
import { EMPTY_STANDING, myDunks, myJudgements, standings } from "@/db/queries";
import { dunkerId, dunkerName } from "@/lib/dunker";
import { biscuitById } from "@/lib/washburn";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Your record",
  description:
    "Every biscuit this browser has sent into the tea, every ruling it has made on somebody else's, and whether the physics agreed.",
  alternates: { canonical: `${SITE_URL}/history` },
  // Nobody else's record is here, and there is nothing to index.
  robots: { index: false, follow: true },
};

const when = (d: Date | null) =>
  d
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
        .format(d)
    : "—";

/*
 * The shell is static and the record is not.
 *
 * `cacheComponents` prerenders what it can and refuses to prerender what it
 * cannot -- and this page is cookies and database all the way down, which
 * is runtime data by definition. Everything that does not depend on who is
 * asking stays out here and ships as HTML; everything that does goes behind
 * the boundary. Same division /witness already makes for its queue.
 */
export default function History() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-5 pb-24 pt-20">
      <HealName />
      <p className="label">Your record</p>
      <Suspense
        fallback={
          <p className="label steeping mt-8">looking up what this browser has done…</p>
        }
      >
        <Record />
      </Suspense>
    </main>
  );
}

async function Record() {
  const me = await dunkerId();
  const name = await dunkerName();

  const [mine, ruled, record] = await Promise.all([
    myDunks(me),
    myJudgements(me, name),
    standings([{ key: "me", dunkerId: me, name }]),
  ]);

  const standing = record.get("me") ?? EMPTY_STANDING;
  // Rulings we only matched by name. Worth saying out loud rather than
  // quietly counting somebody else's work as this person's.
  const guessed = ruled.filter((r) => !r.certain).length;

  return (
    <>
      <h1 className="display mt-1 text-sub">
        {name ? <>Everything you&apos;ve done, {name}.</> : <>Everything this browser has done.</>}
      </h1>
      <p className="mt-3 max-w-prose text-sm text-muted">
        Kept against a cookie, not an account. Clear your cookies and this
        page forgets you — which is the whole of the privacy policy.
        {name ? null : (
          <>
            {" "}
            You haven&apos;t given a name, so your biscuits reach the bench as
            a stranger&apos;s.
          </>
        )}
      </p>

      <StandingGrid
        standing={standing}
        className="mt-8 grid-cols-2 gap-x-6 gap-y-6 border border-line p-6 sm:grid-cols-4"
      />

      <Section
        title="Biscuits you sent in"
        count={mine.length}
        empty={
          <Empty href="/play" cta="Dunk one →">
            Nothing yet. It takes about four seconds and one of those is the
            biscuit being in the tea.
          </Empty>
        }
      >
        {mine.map((d) => {
          const biscuit = biscuitById(d.biscuitId);
          const settled = d.verdict === "survived" || d.verdict === "lost";
          return (
            <li key={d.id} className="border-b border-line last:border-0">
              <Link
                href={`/dunk/${d.id}`}
                className="group flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3 hover:text-tea"
              >
                <span className="text-sm">{biscuit?.name ?? d.biscuitId}</span>
                <span className="tnum text-xs text-muted">
                  {d.teaTempC.toFixed(0)} °C
                  {d.immersionSeconds === null ? "" : ` · ${d.immersionSeconds.toFixed(1)} s`}
                </span>
                <span
                  className={`ml-auto text-xs ${
                    d.verdict === "survived"
                      ? "text-survived"
                      : d.verdict === "lost"
                        ? "text-lost"
                        : "text-muted"
                  }`}
                >
                  {settled
                    ? `${d.verdict === "survived" ? "held" : "broke"}${
                        d.witnessedBy ? `, said ${d.witnessedBy}` : ""
                      }`
                    : d.status === "failed" || d.status === "cancelled"
                      ? "the run stopped"
                      : "still out for judgement"}
                </span>
                <span className="tnum w-full text-xs text-muted sm:w-auto">{when(d.createdAt)}</span>
              </Link>
            </li>
          );
        })}
      </Section>

      <Section
        title="Biscuits you ruled on"
        count={ruled.length}
        empty={
          <Empty href="/witness" cta="Take the bench →">
            You haven&apos;t ruled on anyone else&apos;s yet. Somebody is
            waiting on one right now.
          </Empty>
        }
      >
        {ruled.map((r) => {
          const biscuit = biscuitById(r.biscuitId);
          // Null predictedSurvival means the physics never finished, so
          // there is nothing to have been right or wrong about.
          const agreed =
            r.predictedSurvival === null ? null : (r.verdict === "survived") === r.predictedSurvival;
          return (
            <li key={r.id} className="border-b border-line last:border-0">
              <Link
                href={`/dunk/${r.id}`}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3 hover:text-tea"
              >
                <span className="text-sm">{biscuit?.name ?? r.biscuitId}</span>
                <span className="text-xs text-muted">
                  {r.dunkerName ? `${r.dunkerName}'s` : "a stranger's"}
                </span>
                <span className={`ml-auto text-xs ${r.verdict === "survived" ? "text-survived" : "text-lost"}`}>
                  you said it {r.verdict === "survived" ? "held" : "broke"}
                </span>
                <span className="tnum w-full text-xs sm:w-auto">
                  {agreed === null ? (
                    <span className="text-muted">no physics</span>
                  ) : agreed ? (
                    <span className="text-survived">right</span>
                  ) : (
                    <span className="text-lost">wrong</span>
                  )}
                  <span className="text-muted"> · {when(r.witnessedAt)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </Section>

      {guessed > 0 ? (
        <p className="mt-8 border border-line p-4 text-xs leading-relaxed text-muted">
          {guessed} of these {guessed === 1 ? "was" : "were"} matched by the
          name you rule under rather than by this browser, because the bench
          only started recording which browser made a ruling recently. If
          somebody else has ruled under the same name, {guessed === 1 ? "it" : "some of them"}{" "}
          may be theirs.
        </p>
      ) : null}
    </>
  );
}

function Section({
  title,
  count,
  empty,
  children,
}: {
  title: string;
  count: number;
  empty: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-12">
      <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
        <h2 className="label">{title}</h2>
        <span className="tnum text-xs text-muted">{count}</span>
      </div>
      {count === 0 ? empty : <ul className="mt-1">{children}</ul>}
    </section>
  );
}

function Empty({
  href,
  cta,
  children,
}: {
  href: string;
  cta: string;
  children: React.ReactNode;
}) {
  return (
    <div className="py-6">
      <p className="max-w-prose text-sm text-muted">{children}</p>
      <Link
        href={href}
        className="underline-draw mt-3 inline-flex min-h-11 items-center text-sm text-tea"
      >
        {cta}
      </Link>
    </div>
  );
}
