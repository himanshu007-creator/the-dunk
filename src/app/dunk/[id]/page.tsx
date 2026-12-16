import { Suspense } from "react";
import type { Metadata } from "next";
import { Refresh } from "@/app/refresh";
import { Reveal } from "@/components/reveal";
import { Interventions } from "./buttons";
import { Disclosure } from "@/components/disclosure";
import { Budget } from "./budget";
import { RunTimeline } from "./run-timeline";
import { DEFAULT_CUP, Teacup } from "@/components/teacup";
import { findingsFor, oneDunk, stagesFor } from "@/db/queries";
import { biscuitById } from "@/lib/washburn";
import { TWELVE } from "@/lib/twelve";

type Dunk = NonNullable<Awaited<ReturnType<typeof oneDunk>>>;

const SETTLED = new Set(["survived", "lost", "unobserved"]);

/*
 * The old list's helpers lived here: STANDING, inferred() and took().
 *
 * inferred() guessed which stages had run from their side-effects -- "there
 * are measurements, so the panel must have fired" -- which was a guess
 * dressed as a record and could never show a duration. The run has written a
 * real row per stage for some time now, so the guess had already been
 * demoted to a fallback, and run-timeline.tsx reads the record directly.
 * Nothing calls them any more, so they are gone rather than left to rot.
 */

/**
 * A dunk is one person's result, not a page worth indexing — but the card has
 * to be worth clicking, so the title and description carry the verdict while
 * robots is told to leave it out of the index. opengraph-image.tsx in this
 * folder draws the certificate itself.
 */
export async function generateMetadata({
  params,
}: PageProps<"/dunk/[id]">): Promise<Metadata> {
  const { id } = await params;
  const dunk = await oneDunk(id).catch(() => null);
  const biscuit = dunk ? biscuitById(dunk.biscuitId) : null;
  const name = biscuit?.name ?? "A biscuit";

  const held = dunk?.predictedSurvival;
  const title =
    held === null || held === undefined
      ? `${name} is still in the tea`
      : held
        ? `${name} held`
        : `${name} was lost`;

  const description = dunk
    ? `Dunked at ${dunk.teaTempC.toFixed(0)} °C for ` +
      `${dunk.immersionSeconds?.toFixed(1) ?? "?"} s${dunk.doctrine ? `, ${dunk.doctrine} doctrine` : ""}. ` +
      (dunk.soakedMm !== null && dunk.criticalMm !== null
        ? `${dunk.soakedMm.toFixed(1)} mm soaked against a ${dunk.criticalMm.toFixed(1)} mm limit.`
        : "The Apparatus is still measuring.")
    : "A record in the Apparatus.";

  return {
    title,
    description,
    robots: { index: false, follow: true },
    openGraph: { title, description, url: `/dunk/${id}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function DunkPage({ params }: PageProps<"/dunk/[id]">) {
  // `params` is runtime data: awaiting it above the boundary would stop Next
  // from prerendering the shell at all. The promise goes down, not the value.
  return (
    <main className="mx-auto max-w-3xl px-5 pb-16 pt-24">
      <Suspense fallback={<p className="label steeping">opening the record…</p>}>
        <Record params={params} />
      </Suspense>
    </main>
  );
}

async function Record({ params }: { params: PageProps<"/dunk/[id]">["params"] }) {
  const { id } = await params;
  const dunk = await oneDunk(id);

  if (!dunk) {
    return (
      <>
        <Refresh everyMs={1500} />
        <p className="label steeping">
          The Apparatus has been told. Waiting for it to open the record…
        </p>
      </>
    );
  }

  // Two different columns, written by two different things at two different
  // times, and the page was watching the slower one.
  //
  // `verdict` is written by witnessDunk, synchronously, inside the Server
  // Action that the ruling itself runs: the moment a stranger decides, it is
  // in the row. `status` is written by the dunk function when it resumes
  // from step.waitForEvent, and that resume has to win a concurrency slot
  // first. So a dunker whose biscuit had already been ruled on sat watching
  // "the Apparatus is working" while the answer sat in the row they were
  // polling, two seconds at a time, for as long as the queue took.
  //
  // Read the verdict when there is one. Keep polling either way until the
  // run has actually finished, because the Kettle's narration lands later
  // still and freezing the page at first sight of a verdict would lose it.
  const ruled = dunk.verdict === "survived" || dunk.verdict === "lost";
  const shownVerdict = ruled ? dunk.verdict : dunk.status;
  const settled = SETTLED.has(dunk.status) || ruled;
  const finished = SETTLED.has(dunk.status);
  const [findings, stageRows] = await Promise.all([findingsFor(id), stagesFor(id)]);
  /** Stage number -> what that stage actually did on this run. */
  const biscuit = biscuitById(dunk.biscuitId);

  return (
    <>
      <Refresh stop={finished} everyMs={2000} />

      <h1 className="label">
        {biscuit?.name ?? dunk.biscuitId}
        {settled ? ` · ${dunk.teaTempC.toFixed(0)} °C` : ""}
        {dunk.immersionSeconds ? ` · ${dunk.immersionSeconds.toFixed(1)} s under` : ""}
        {dunk.immersionMm ? ` · ${dunk.immersionMm.toFixed(0)} mm deep` : ""}
      </h1>
      {settled ? (
        <p className="mt-2 text-sm text-muted">
          The tea was {dunk.teaTempC.toFixed(0)} °C. Did you read the steam right?
        </p>
      ) : null}

      {/* ---------------------------------------------------------------- */}
      {/* Settled: the reveal. Numbers appear here and nowhere earlier.     */}
      {/* ---------------------------------------------------------------- */}
      {settled && dunk.predictedSurvival !== null ? (
        <Reveal
          verdict={shownVerdict as "survived" | "lost" | "unobserved"}
          predictedSurvival={dunk.predictedSurvival}
          biscuitId={dunk.biscuitId}
          tempC={dunk.teaTempC}
          seconds={dunk.immersionSeconds}
          depthMm={dunk.immersionMm}
          cupColor={dunk.cupColor}
          cupText={dunk.cupText}
          soakedMm={dunk.soakedMm ?? 0}
          criticalMm={dunk.criticalMm ?? 0}
          doctrine={dunk.doctrine ?? "unknown doctrine"}
          witnessedBy={dunk.witnessedBy}
          narration={dunk.narration}
        />
      ) : dunk.status === "awaiting-witness" ? (
        <section className="panel mt-8 p-6 text-center">
          <p className="text-lg text-tea">The biscuit is out of the tea.</p>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted">
            What happened to it is now a question for a stranger. The run is parked
            at <code className="text-steam">step.waitForEvent</code> for up to
            forty-eight hours, holding its place, costing nothing, waiting for
            somebody who has never met you to rule.
          </p>
          <p className="mt-4 text-xs text-muted">
            You will not be shown the measurements until they have. That would be
            telling.
          </p>
          <p className="label steeping mt-5">awaiting a stranger</p>
        </section>
      ) : dunk.status === "cancelled" || dunk.failureReason ? (
        <section className="panel mt-8 p-6">
          <p className="text-lost">{dunk.failureReason ?? "The dunk was called off."}</p>
        </section>
      ) : (
        <section className="mt-8 flex flex-col items-center">
          <Teacup
            biscuit={biscuit ?? null}
            tempC={dunk.teaTempC}
            phase="dunking"
            soak={Math.min(1, (dunk.soakedMm ?? 0) / (dunk.criticalMm || 1))}
            cupColor={dunk.cupColor ?? DEFAULT_CUP}
            {...(dunk.cupText ? { cupText: dunk.cupText } : {})}
            className="w-full max-w-[260px]"
          />
          <p className="label steeping mt-4">the apparatus is working</p>
          <p className="mt-2 max-w-sm text-center text-sm text-muted">
            Twelve stages, running on your biscuit right now. Changed your mind?
          </p>
          <div className="mt-4">
            <Interventions dunkId={dunk.id} />
          </div>
        </section>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Everything technical, folded away. A visitor who only wanted to    */}
      {/* dunk a biscuit never has to open this; an engineer opens it once   */}
      {/* and sees the whole run.                                            */}
      {/* ---------------------------------------------------------------- */}
      <Disclosure
        className="mt-12"
        summary="See how it went"
        hint={
          findings.length === 0
            ? "Every stage this biscuit passed through, how long each one took, and the panel's measurements once it reports."
            : `Every stage this biscuit passed through, how long each one took, and all ${findings.length} measurements the panel took on it.`
        }
      >
        {/* Shown without being asked for, because it is the one piece of
            engineering here that changed what you experienced. */}
        <Budget />

        <div className="mt-8">
          <RunTimeline rungs={TWELVE} rows={stageRows} />
        </div>

        {/* ---------------------------------------------------------------- */}
        {/* The panel. Twelve runs, batched into three writes.                */}
        {/* ---------------------------------------------------------------- */}
        <p className="label mt-10">
          Panel findings ({findings.length}/12) &middot; {dunk.ledgerWrites} ledger write
          {dunk.ledgerWrites === 1 ? "" : "s"}
        </p>
        <ul className="mt-3 divide-y divide-line border border-line text-sm">
          {findings.length === 0 ? (
            <li className="p-3 text-muted">The panel has not reported.</li>
          ) : (
            findings.map((f) => (
              <li key={f.id} className="flex items-baseline justify-between gap-4 p-3">
                <span>
                  <span className="text-muted">{f.property}</span>: {f.finding}
                </span>
                <span className="shrink-0 text-xs text-tea">{f.value.toFixed(2)}</span>
              </li>
            ))
          )}
        </ul>
      </Disclosure>
    </>
  );
}
