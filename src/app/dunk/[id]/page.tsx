import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { Refresh } from "@/app/refresh";
import { Reveal } from "@/components/reveal";
import { Interventions } from "./buttons";
import { Disclosure } from "@/components/disclosure";
import { Budget } from "./budget";
import { Progress } from "./progress";
import { RunTimeline } from "./run-timeline";
import { elapsedOf, playedStages, spoken } from "./run-shape";
import { Who } from "@/components/who";
import { PrimitiveMark } from "@/components/primitive-marks";
import { DEFAULT_CUP, Teacup } from "@/components/teacup";
import { findingsFor, oneDunk, pulseSignature, stagesFor, standings } from "@/db/queries";
import { biscuitById } from "@/lib/washburn";
import { TWELVE } from "@/lib/twelve";

type Dunk = NonNullable<Awaited<ReturnType<typeof oneDunk>>>;

/**
 * Statuses that mean the run is over, one way or another.
 *
 * `failed` and `cancelled` are new, and until The Coroner existed nothing
 * ever wrote them -- which is why a run that threw left its row saying
 * "assaying" and this page told the dunker it was still working for as long
 * as they cared to watch.
 */
const SETTLED = new Set(["survived", "lost", "unobserved", "failed", "cancelled"]);

/**
 * How long a non-terminal run may go quiet before it is simply over.
 *
 * Not a tuning knob, and no longer one number. It is whatever the longest
 * legitimate silence is at the point the run has actually reached, and that
 * used to be twelve minutes because the dunk sat on the panel's ten-minute
 * `waitForEvent`. It does not sit on that any more -- nobody waits for the
 * panel -- so twelve minutes is now pure delay, spent telling somebody the
 * apparatus is working when it stopped eight minutes ago.
 *
 * `assaying`: the capillary service may legitimately take its whole retry
 * budget, which is WORST_CASE in capillary-service.ts (94.5s as of writing).
 * Four minutes is that plus the rest of the pipeline and a queue for a seat.
 * Deliberately not imported: that module pulls the whole Inngest client in
 * behind it, and this is a page.
 *
 * `awaiting-witness`: bounded by CONNOISSEUR_AFTER, which is one minute,
 * plus the bot's ruling and the resume queued behind it.
 *
 * Both are generous on purpose. Calling a live run dead is a worse error
 * than admitting a dead one slowly, so these are ceilings, not estimates.
 *
 * The Coroner marks failures as they happen -- when it can get a seat, which
 * is what SEATS.coroner was wrong about -- and this covers the rest.
 */
const deadAfterMs = (status: string) =>
  status === "awaiting-witness" ? 3 * 60_000 : 4 * 60_000;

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
  // A run The Coroner has closed is not "still in the tea". That title goes
  // out on every shared link and every OG card, so it is the one place a
  // dead run must not keep claiming to be alive.
  const stopped = dunk?.status === "failed" || dunk?.status === "cancelled";
  const title = stopped
    ? `${name}: the run stopped`
    : held === null || held === undefined
      ? `${name} is still in the tea`
      : held
        ? `${name} held`
        : `${name} was lost`;

  const description = stopped
    ? dunk?.failureReason ??
      "The Apparatus stopped before it reached a verdict. Nothing will be ruled on."
    : dunk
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
    // No row yet. Usually that is the second between the event being sent
    // and the run inserting it -- but it is also what a mistyped or stale
    // link looks like, and that one never resolves. So it gives up out loud
    // after thirty seconds rather than spinning at somebody forever.
    return (
      <>
        <Refresh
          pulse={`/api/pulse/${id}`}
          signature=""
          everyMs={1500}
          maxPolls={20}
          exhausted={
            <div className="panel mt-6 p-6">
              <p className="text-lost">
                There is no record under this reference.
              </p>
              <p className="mt-2 text-sm text-muted">
                Either the link is wrong, or the Apparatus never opened one.
                Nothing was dunked, so there is nothing to show and nothing to
                rule on.
              </p>
              <Link
                href="/play"
                className="underline-draw mt-4 inline-flex min-h-11 items-center text-sm text-tea"
              >
                Dunk one yourself →
              </Link>
            </div>
          }
        >
          <p className="label steeping">
            The Apparatus has been told. Waiting for it to open the record…
          </p>
        </Refresh>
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
  const finished = SETTLED.has(dunk.status);
  const settled = finished || ruled;
  const [findings, stageRows] = await Promise.all([findingsFor(id), stagesFor(id)]);

  // Who ruled on this, and what else they have ruled on. Only looked up
  // once there is somebody to look up -- an unjudged dunk asks nothing.
  const judgeRecord = dunk.witnessedBy
    ? (
        await standings([
          { key: "judge", dunkerId: dunk.witnessedById, name: dunk.witnessedBy },
        ])
      ).get("judge")
    : undefined;
  const biscuit = biscuitById(dunk.biscuitId);
  /** The stages that actually executed, in the order they did. */
  const played = playedStages(stageRows);

  // ---------------------------------------------------------------------
  // Is this run over, and did it end with anything to show?
  //
  // Those are two questions and the page used to conflate them. A run can
  // be over with a full result (the usual case), over with a partial one
  // (a verdict arrived but the run died before filing it -- there is one
  // of those in production), or over with nothing at all.
  // ---------------------------------------------------------------------
  const died = dunk.status === "failed" || dunk.status === "cancelled";

  /** The last time anything at all happened on this run. */
  const lastSign = Math.max(
    +new Date(dunk.createdAt),
    ...stageRows.map((r) => +new Date(r.startedAt) + (r.durationMs ?? 0))
  );
  // The Coroner marks failures as they happen. This catches the ones that
  // died before it existed, and anything it cannot be told about.
  const stalled = !finished && Date.now() - lastSign > deadAfterMs(dunk.status);

  /** Nothing is running and nothing is coming. */
  const over = died || stalled;

  /**
   * What there is to reveal, if anything.
   *
   * This used to be `shownVerdict = ruled ? verdict : status`, cast to the
   * verdict union at the call site. That cast is now actively dangerous:
   * with `failed` and `cancelled` in SETTLED, a dead run would have walked
   * into the Reveal as the string "failed" and been rendered as "a stranger
   * said it broke", which nobody said. An object or null instead, so the
   * reveal only happens when there is genuinely something to reveal and the
   * two values travel together.
   */
  const outcome: "survived" | "lost" | "unobserved" | null = ruled
    ? (dunk.verdict as "survived" | "lost")
    : dunk.status === "survived" || dunk.status === "lost"
      ? dunk.status
      : dunk.status === "unobserved"
        ? "unobserved"
        : null;
  const reveal =
    outcome !== null && dunk.predictedSurvival !== null
      ? { outcome, predictedSurvival: dunk.predictedSurvival }
      : null;

  // Shown unless the run finished cleanly, in which case the reveal is the
  // answer and a full progress bar underneath it is noise. When the run
  // died but still has a result, it goes BELOW the reveal: the dunker gets
  // what they came for first, and the bad news about the run second.
  const progress =
    reveal && !over ? null : (
      <Progress
        stages={stageRows.map((r) => ({ stage: r.stage, durationMs: r.durationMs }))}
        // Not a stage duration: a replayed ping can close a stage that never
        // finished its work. These two columns are written by the step that
        // produced them and by nothing else.
        measured={dunk.criticalMm !== null}
        immersed={dunk.immersionSeconds !== null}
        ruled={ruled}
        stalled={over}
        failureReason={dunk.failureReason}
      />
    );

  return (
    <>
      <Refresh
        pulse={`/api/pulse/${id}`}
        // Built by the same formatter the route answers with, so this only
        // moves when something a reader would notice has moved.
        signature={pulseSignature({
          status: dunk.status,
          verdict: dunk.verdict,
          stages: stageRows.length,
          findings: findings.length,
          narrated: dunk.narration !== null,
        })}
        stop={finished || stalled}
        everyMs={2000}
      />

      <h1 className="label">
        {biscuit?.name ?? dunk.biscuitId}
        {settled ? ` · ${dunk.teaTempC.toFixed(0)} °C` : ""}
        {dunk.immersionSeconds ? ` · ${dunk.immersionSeconds.toFixed(1)} s under` : ""}
        {dunk.immersionMm ? ` · ${dunk.immersionMm.toFixed(0)} mm deep` : ""}
      </h1>
      {/* Only where there is an outcome to have read right. Asking it of a
          run that was cancelled mid-sleep is asking about a test nobody
          ever sat. */}
      {reveal ? (
        <p className="mt-2 text-sm text-muted">
          The tea was {dunk.teaTempC.toFixed(0)} °C. Did you read the steam right?
        </p>
      ) : null}

      {reveal ? null : progress}

      {/* ---------------------------------------------------------------- */}
      {/* Settled: the reveal. Numbers appear here and nowhere earlier.     */}
      {/* ---------------------------------------------------------------- */}
      {reveal ? (
        <Reveal
          verdict={reveal.outcome}
          predictedSurvival={reveal.predictedSurvival}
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
          judge={
            <Who
              name={dunk.witnessedBy}
              standing={judgeRecord}
              // The rulings that predate witnessedById can only be found by
              // name, and the card says so rather than overstating it.
              uncertain={dunk.witnessedById === null}
              className="text-inherit"
            />
          }
          narration={dunk.narration}
        />
      ) : over ? (
        // Nothing to reveal and nothing still running. The progress box
        // above has already said so, in words, with a way out; repeating it
        // here in the Apparatus's voice would be the third time.
        null
      ) : dunk.status === "awaiting-witness" ? (
        <section className="panel mt-8 p-6 text-center">
          <p className="text-lg text-tea">The biscuit is out of the tea.</p>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted">
            What happened to it is now a question for a stranger. The run is parked
            at <code className="text-steam">step.waitForEvent</code>, holding its
            place and costing nothing, waiting for somebody who has never met you
            to rule. If nobody does within a minute, the Connoisseur rules instead
            &mdash; on exactly what a person would see, so it is regularly wrong.
          </p>
          <p className="mt-4 text-xs text-muted">
            You will not be shown the measurements until they have. That would be
            telling.
          </p>
          <p className="label steeping mt-5">awaiting a stranger</p>

          {/* Nothing here needs watching, and the wait is a minute. Go and do
              something; the record keeps itself, and /history lists every dunk
              with the state it is actually in. */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-5">
            <Link
              href="/play"
              className="underline-draw inline-flex min-h-11 items-center text-sm text-tea"
            >
              Dunk another →
            </Link>
            <Link
              href="/history"
              className="inline-flex min-h-11 items-center text-sm text-muted underline decoration-dotted underline-offset-4 hover:text-ink"
            >
              see all your dunks
            </Link>
          </div>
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

      {/* A run that died still holding a result: the dunker gets what they
          came for above, and only then learns the Apparatus never filed it. */}
      {reveal ? progress : null}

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
        preview={
          played.length === 0 ? null : (
            <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {/* The run itself, in the order it happened, at the size of a
                  row of stamps. Same marks, same order as the timeline
                  behind the door, built from the same helper. */}
              <span className="flex flex-wrap items-center gap-1.5">
                {played.map((r) => (
                  <PrimitiveMark
                    key={r.stage}
                    day={r.stage}
                    className="h-4 w-4 shrink-0 text-tea"
                  />
                ))}
              </span>
              <span className="tnum text-xs text-muted">
                {played.length} stages &middot; {spoken(elapsedOf(played))}
                {findings.length > 0 ? ` · ${findings.length} measurements` : ""}
              </span>
            </span>
          )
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
