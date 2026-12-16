import { Suspense } from "react";
import { Refresh } from "@/app/refresh";
import { Reveal } from "@/components/reveal";
import { Interventions } from "./buttons";
import { findingsFor, oneDunk } from "@/db/queries";
import { biscuitById } from "@/lib/washburn";
import { TWELVE } from "@/lib/twelve";

type Dunk = NonNullable<Awaited<ReturnType<typeof oneDunk>>>;

const SETTLED = new Set(["survived", "lost", "unobserved"]);

/**
 * Which rungs the run has actually climbed, read off the record rather than
 * guessed. Days 6, 7, 8 and 10 are configuration: they are in force for the
 * whole run and have no moment of their own.
 */
const STANDING = new Set([6, 7, 8, 10]);

function reached(day: number, d: Dunk): boolean {
  switch (day) {
    case 1:
    case 2:
      return true;
    case 3:
    case 9:
      return d.measurements > 0;
    case 11:
      return d.ledgerWrites > 0;
    case 4:
      return d.measurements >= 12;
    case 12:
      return d.doctrine !== null;
    case 5:
      return d.immersionSeconds !== null;
    default:
      return true;
  }
}

export default function DunkPage({ params }: PageProps<"/dunk/[id]">) {
  // `params` is runtime data: awaiting it above the boundary would stop Next
  // from prerendering the shell at all. The promise goes down, not the value.
  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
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

  const settled = SETTLED.has(dunk.status);
  const findings = await findingsFor(id);
  const biscuit = biscuitById(dunk.biscuitId);

  return (
    <>
      <Refresh stop={settled} everyMs={2000} />

      <p className="label">
        {biscuit?.name ?? dunk.biscuitId} · {dunk.teaTempC.toFixed(0)} °C
        {dunk.immersionSeconds ? ` · held ${dunk.immersionSeconds.toFixed(1)} s` : ""}
      </p>
      <h1 className="mt-1 break-all text-xs text-muted">{dunk.id}</h1>

      {/* ---------------------------------------------------------------- */}
      {/* Settled: the reveal. Numbers appear here and nowhere earlier.     */}
      {/* ---------------------------------------------------------------- */}
      {settled && dunk.predictedSurvival !== null ? (
        <Reveal
          verdict={dunk.status as "survived" | "lost" | "unobserved"}
          predictedSurvival={dunk.predictedSurvival}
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
        <section className="mt-8">
          <p className="label steeping">the apparatus is working</p>
          <div className="mt-4">
            <Interventions dunkId={dunk.id} />
          </div>
        </section>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* The twelve, lighting up as the run climbs them.                   */}
      {/* ---------------------------------------------------------------- */}
      <p className="label mt-12">The twelve, as performed</p>
      <ol className="mt-3 divide-y divide-line border border-line text-sm">
        {TWELVE.map((rung) => {
          const done = reached(rung.day, dunk);
          const standing = STANDING.has(rung.day);
          return (
            <li key={rung.day} className={`p-3 ${done ? "" : "opacity-40"}`}>
              <div className="flex items-baseline gap-3">
                <span className="w-14 shrink-0 text-xs text-muted">Day {rung.day}</span>
                <a className="text-tea hover:underline" href={rung.doc}>
                  {rung.primitive}
                </a>
                <span className="ml-auto text-xs text-muted">
                  {standing ? "in force" : done ? "done" : "pending"}
                </span>
              </div>
              <p className="mt-1 pl-[4.25rem] text-muted">{rung.gag}</p>
              <code className="mt-1 block overflow-x-auto pl-[4.25rem] text-xs text-steam">
                {rung.config}
              </code>
            </li>
          );
        })}
      </ol>

      {/* ---------------------------------------------------------------- */}
      {/* The panel. Twelve runs, batched into three writes.                */}
      {/* ---------------------------------------------------------------- */}
      <p className="label mt-10">
        Panel findings ({findings.length}/12) · {dunk.ledgerWrites} ledger write
        {dunk.ledgerWrites === 1 ? "" : "s"}
      </p>
      <ul className="mt-3 divide-y divide-line border border-line text-sm">
        {findings.length === 0 ? (
          <li className="p-3 text-muted">The panel has not reported.</li>
        ) : (
          findings.map((f) => (
            <li key={f.id} className="flex items-baseline justify-between gap-4 p-3">
              <span>
                <span className="text-muted">{f.property}</span> — {f.finding}
              </span>
              <span className="shrink-0 text-xs text-tea">{f.value.toFixed(2)}</span>
            </li>
          ))
        )}
      </ul>
    </>
  );
}
