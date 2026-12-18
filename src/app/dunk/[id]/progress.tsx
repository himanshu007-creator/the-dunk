import Link from "next/link";

/**
 * Where your biscuit has got to, for somebody who did not come here for
 * Inngest.
 *
 * The run timeline below this is honest and detailed and completely useless
 * to a person who wants to know whether anything is still happening. It is
 * ordered by execution rather than by narrative, it is measured in
 * milliseconds, and it is behind a disclosure. So this is the other half:
 * five things in plain words, no primitive names, nothing folded away.
 *
 * Five, not twelve. Nine of the twelve actually fire -- days 6, 8 and 10 are
 * standing constraints that never execute -- and several of the nine are
 * bookkeeping a dunker has no reason to care about. These five are the ones
 * that are true statements about a biscuit.
 *
 * It reads the stage rows the page has already fetched. No new query, no
 * client JavaScript, no second source of truth about how far along anything
 * is.
 */

type Step = {
  /** The stage row that proves this happened. */
  stage: number | null;
  /**
   * Whether the row merely has to exist, or has to have finished.
   *
   * A stage row is written when a stage BEGINS, so its existence proves the
   * Apparatus started something, not that it got anywhere. For "the biscuit
   * is measured" and "it went in and came out" that difference is the whole
   * claim: a run that died inside the capillary measurement had a stage 3
   * row and had measured nothing.
   *
   * The test is `durationMs`, not the label. A stage's label is written by
   * its first ping and `recordStage` only upserts `detail`, so stage 3 says
   * "capillary-measurement" forever even after it has measured. The
   * duration is filled in by the next stage closing this one.
   *
   * Stage 4 needs it too: arriving on the bench is not the same as being
   * ruled on, and a run still parked there must read "waiting for a
   * stranger", not "writing the verdict down". Only stage 2 is exempt, and
   * only because its single ping already says "the Apparatus accepts the
   * specimen" -- there is no second half to that one.
   */
  needsDone?: true;
  /**
   * A column on the dunk itself that proves this happened, preferred over
   * the stage row wherever one exists.
   *
   * Because a duration does NOT mean success. `ping()` is a bare call, not
   * a step, so every time the function retries it replays all the pings
   * before the failure -- and a replayed ping closes whatever stage was
   * open, stamping a duration on a stage that never finished its work.
   * Caught with the instrument forced to fail: stage 3 was closed at 59.7s
   * by a replayed stage 2 ping, and the page told the dunker their biscuit
   * had been measured when nothing had measured it.
   *
   * These columns are written by the step that produced them and by
   * nothing else, so they cannot be set by a replay that never got there.
   */
  fact?: "measured" | "immersed";
  /** Once it has happened. */
  done: string;
  /** While it is happening. */
  doing: string;
};

const STEPS: Step[] = [
  { stage: 2, done: "The tea is poured and the biscuit accepted", doing: "pouring the tea and finding you a biscuit" },
  { stage: 3, fact: "measured", done: "The biscuit is measured", doing: "measuring the biscuit" },
  { stage: 5, fact: "immersed", done: "It went into the tea, and came out", doing: "holding it under the tea" },
  { stage: 4, needsDone: true, done: "It is on the bench, and somebody looked", doing: "waiting for a stranger to rule on it" },
  { stage: null, done: "The verdict is in", doing: "writing the verdict down" },
];

export function Progress({
  stages,
  measured,
  immersed,
  ruled,
  stalled,
  failureReason,
}: {
  /** The stages this run reached, and how long each took if it finished. */
  stages: { stage: number; durationMs: number | null }[];
  /** `criticalMm` is on the dunk: the Capillary Service returned a number. */
  measured: boolean;
  /** `immersionSeconds` is on the dunk: it went under and came back out. */
  immersed: boolean;
  /** Somebody, or the Connoisseur, has ruled. */
  ruled: boolean;
  /** Nothing is running any more and nothing is coming. */
  stalled: boolean;
  failureReason: string | null;
}) {
  const reached = STEPS.map((s) => {
    if (s.fact) return s.fact === "measured" ? measured : immersed;
    if (s.stage === null) return ruled;
    const row = stages.find((r) => r.stage === s.stage);
    if (!row) return false;
    return s.needsDone ? row.durationMs !== null : true;
  });
  // Where we are is the FIRST thing not yet done, not the count of things
  // done. Those differ whenever a later milestone lands before an earlier
  // one -- which is exactly what happens when a stranger rules on a dunk
  // whose run has already died at the wait, and counting would then have
  // claimed the Apparatus was "writing the verdict down" forever.
  const doneCount = reached.filter(Boolean).length;
  const firstOpen = reached.findIndex((r) => !r);
  const complete = firstOpen === -1;
  const current = STEPS[complete ? STEPS.length - 1 : firstOpen]!;

  // Red only when there is genuinely nothing. A dunk that was ruled on and
  // then failed to file itself still gave its dunker a real answer, and
  // painting that bar as a failure would tell them the opposite.
  const unanswered = stalled && !ruled;
  const tone = unanswered ? "bg-lost" : "bg-tea";

  return (
    <section
      className={`mt-8 border p-5 ${unanswered ? "border-lost/50" : "border-line"}`}
      aria-labelledby="progress-heading"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="label" id="progress-heading">
          {stalled ? "How far it got" : complete ? "All five done" : "Where your biscuit is"}
        </p>
        <p className="tnum text-xs text-muted">
          {doneCount} of {STEPS.length}
        </p>
      </div>

      {/* The graphic is aria-hidden and the sentence under it is the text
          equivalent, already in the DOM. No aria-label to drift out of step
          with what is drawn, and nothing announced twice. `title` names each
          segment for a pointer without adding a second thing to announce. */}
      <ol aria-hidden="true" className="mt-3 flex gap-1">
        {STEPS.map((s, i) => (
          <li
            key={s.done}
            title={s.done}
            className={`h-1.5 flex-1 ${
              reached[i]
                ? tone
                : !stalled && i === firstOpen
                  ? `${tone} opacity-40 steeping`
                  : "bg-line"
            }`}
          />
        ))}
      </ol>

      <p className="mt-3 text-sm text-ink">
        {stalled
          ? ruled
            ? "Somebody did rule on it. The run itself stopped before it could write that down."
            : `It stopped while ${current.doing}.`
          : complete
            ? "Everything that was going to happen has happened."
            : `Right now: ${current.doing}.`}
      </p>

      {/* ------------------------------------------------------------------ */}
      {/* The whole point of this box when a run has died: say so, in the    */}
      {/* one place a non-technical visitor is already looking, rather than  */}
      {/* leaving them watching a spinner that will never stop.              */}
      {/* ------------------------------------------------------------------ */}
      {stalled ? (
        <div className="mt-4 border-t border-line pt-4">
          {ruled ? (
            <p className="text-sm text-ink">
              The verdict above is real and it stands — the Apparatus simply
              never got as far as filing the run that asked for it. Nothing is
              still running, so there is nothing left to wait for.
            </p>
          ) : (
            <p className="text-sm text-lost">
              The Apparatus stopped here. Nothing is still running, and{" "}
              <strong className="font-normal text-ink">
                no judgement is needed
              </strong>{" "}
              — nobody will be asked to rule on this one, so there is nothing
              left to wait for.
            </p>
          )}
          {failureReason ? (
            <p className="mt-2 text-sm text-muted">{failureReason}</p>
          ) : ruled ? null : (
            <p className="mt-2 text-sm text-muted">
              The run went quiet without filing a reason, which usually means
              an instrument gave up and took the dunk with it. The record stays
              exactly as it is.
            </p>
          )}
          <Link
            href="/play"
            className="underline-draw mt-4 inline-flex min-h-11 items-center text-sm text-tea"
          >
            Dunk another one →
          </Link>
        </div>
      ) : null}
    </section>
  );
}
