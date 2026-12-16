import { Suspense } from "react";
import type { Metadata } from "next";
import { Disclosure } from "@/components/disclosure";
import Link from "next/link";
import { Refresh } from "@/app/refresh";
import { Replay } from "./replay";
import { Verdict } from "./verdict";
import { awaitingWitness, findingsForMany, reviewerAccuracy } from "@/db/queries";
import { biscuitById } from "@/lib/washburn";

export const metadata: Metadata = {
  title: "The review bench",
  description:
    "Rule on a stranger's biscuit from the assay findings alone. You are shown what " +
    "the panel measured, not what the physics concluded, and each ruling resumes a " +
    "durable run parked at step.waitForEvent.",
  alternates: { canonical: "/witness" },
};

export default function WitnessPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 pb-16 pt-24">
      <p className="label">Somebody else&apos;s biscuit</p>
      <h1 className="display mt-2 text-act text-tea">Be the judge</h1>
      <p className="mt-3 text-base text-ink">
        A stranger dunked a biscuit and let go. Below are the measurements
        taken off it. You decide: did it survive, or did it break?
      </p>
      <p className="mt-3 text-sm text-muted">
        You are shown what was measured. You are not shown what the Apparatus
        concluded — that would be telling. You can be wrong, and if you are,
        the person whose biscuit it was will be told exactly how wrong.
      </p>

      <Disclosure
        className="mt-6"
        summary="What happens when I rule?"
        hint="The technical account, for anyone who wants it."
      >
        <p className="text-sm text-muted">
          Each dunk is a workflow that has been parked at{" "}
          <code className="text-steam">step.waitForEvent</code> for up to
          forty-eight hours, holding its place and costing nothing, waiting for
          a human verdict. Your ruling is the event it resumes on. It is then
          compared against the Washburn calculation and used to score the
          experiment variant that produced the dunk — hours after that variant
          was chosen, which is the whole reason the run has to be durable.
        </p>
      </Disclosure>

      <Suspense fallback={<p className="label steeping mt-8">looking for unobserved biscuits…</p>}>
        <Queue />
      </Suspense>
    </main>
  );
}

async function Queue() {
  const [queue, accuracy] = await Promise.all([awaitingWitness(), reviewerAccuracy()]);
  const evidence = await findingsForMany(queue.map((d) => d.id));

  return (
    <>
      <Refresh everyMs={6000} />

      <p className="label mt-8">
        Reviewers before you have agreed with the physics{" "}
        <span className="text-tea">
          {accuracy.ruled > 0
            ? `${Math.round((accuracy.agreed / accuracy.ruled) * 100)}% of ${accuracy.ruled} times`
            : "no times yet"}
        </span>
      </p>

      {/* The queue reloads every six seconds. Announce what changed, or a
          screen-reader user is handed a silently different page. */}
      <div className="mt-3 space-y-px" aria-live="polite" aria-atomic="false">
        {queue.length === 0 ? (
          <p className="border border-line p-4 text-sm text-muted">
            Nothing is waiting. Every biscuit has been observed.
          </p>
        ) : (
          queue.map((d) => {
            const biscuit = biscuitById(d.biscuitId);
            const findings = evidence.get(d.id) ?? [];
            return (
              <article key={d.id} className="panel p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link
                    href={`/dunk/${d.id}`}
                    className="-my-1 inline-flex min-h-6 items-center text-sm hover:text-tea"
                  >
                    {biscuit?.name ?? d.biscuitId}
                    <span className="text-muted"> · {biscuit?.origin}</span>
                  </Link>
                  <span className="text-xs text-muted">
                    {d.teaTempC.toFixed(0)} °C · held{" "}
                    {d.immersionSeconds?.toFixed(1) ?? "?"} s · {d.doctrine}
                  </span>
                </div>

                {biscuit ? (
                  <p className="mt-1 text-xs text-muted">{biscuit.note}</p>
                ) : null}

                {/* Watch what they actually did before reading what was
                    measured. The replay is the act; the findings are the
                    evidence; the verdict is yours. */}
                <div className="mt-4 sm:flex sm:items-start sm:gap-5">
                  <Replay
                    biscuit={biscuit ?? null}
                    tempC={d.teaTempC}
                    depthMm={d.immersionMm ?? d.requestedDepthMm ?? 12}
                    seconds={d.immersionSeconds ?? 1}
                    cupColor={d.cupColor}
                    cupText={d.cupText}
                  />
                  <p className="mt-3 flex-1 text-sm text-muted sm:mt-0">
                    Their cup, their biscuit, lowered to{" "}
                    <span className="tabular-nums text-tea">
                      {(d.immersionMm ?? d.requestedDepthMm ?? 0).toFixed(0)} mm
                    </span>{" "}
                    and held for{" "}
                    <span className="tabular-nums text-tea">
                      {(d.immersionSeconds ?? 0).toFixed(1)} s
                    </span>
                    . How far the tea climbed into it is not shown — that is
                    the part you are being asked to judge.
                  </p>
                </div>

                <p className="label mt-5">
                  Panel findings — {findings.length} of 12, committed in{" "}
                  {d.ledgerWrites} write{d.ledgerWrites === 1 ? "" : "s"}
                </p>
                <ul className="mt-2 grid gap-x-6 gap-y-1 text-xs md:grid-cols-2">
                  {findings.map((f) => (
                    <li key={f.id} className="flex gap-2">
                      <span className="shrink-0 text-tea">{f.value.toFixed(2)}</span>
                      <span className="text-muted">{f.finding}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4">
                  <Verdict dunkId={d.id} />
                </div>
              </article>
            );
          })
        )}
      </div>
    </>
  );
}
