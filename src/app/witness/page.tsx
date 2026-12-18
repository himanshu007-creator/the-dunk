import { Suspense } from "react";
import type { Metadata } from "next";
import { Disclosure } from "@/components/disclosure";
import Link from "next/link";
import { Gauges } from "@/components/gauge";
import { Deck, type DeckCase } from "./deck";
import { Panel } from "./panel";
import { Replay } from "./replay";
import { dunkerId } from "@/lib/dunker";
import {
  awaitingWitness,
  findingsForMany,
  reviewerAccuracy,
  standings,
} from "@/db/queries";
import { Who } from "@/components/who";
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
        A stranger dunked a biscuit and let go. Below are the measurements taken
        off it. You decide: did it survive, or did it break?
      </p>
      <p className="mt-3 text-sm text-muted">
        You are shown what was measured. You are not shown what the Apparatus
        concluded. That would be telling. You can be wrong, and if you are, the
        person whose biscuit it was will be told exactly how wrong.
      </p>

      <Disclosure
        className="mt-6"
        summary="What happens when I rule?"
        hint="The technical account, for anyone who wants it."
      >
        <p className="text-sm text-muted">
          Each dunk is a workflow that has been parked at{" "}
          <code className="text-steam">step.waitForEvent</code>, holding its
          place and costing nothing, waiting for a human verdict. Your ruling is
          the event it resumes on, and you have about a minute before the
          Connoisseur rules in your place. It is then
          compared against the Washburn calculation and used to score the
          experiment variant that produced the dunk, hours after that variant
          was chosen, which is the whole reason the run has to be durable.
        </p>
      </Disclosure>

      <Suspense
        fallback={
          <p className="label steeping mt-8">
            looking for unobserved biscuits…
          </p>
        }
      >
        <Queue />
      </Suspense>
    </main>
  );
}

async function Queue() {
  // Who is looking. The same cookie the dunk was filed under, so the bench
  // can withhold your own biscuits from you -- a bench where you can rule on
  // your own dunk is not a bench, it is a mirror.
  const me = await dunkerId();
  const [queue, accuracy] = await Promise.all([
    awaitingWitness(12, me),
    reviewerAccuracy(),
  ]);
  const evidence = await findingsForMany(queue.map((d) => d.id));

  // One query for the whole deck, not one per card. Keyed by dunk id
  // because two cards can belong to the same dunker and each still needs
  // its own lookup to be trivial at render time.
  const records = await standings(
    queue.map((d) => ({ key: d.id, dunkerId: d.dunkerId, name: d.dunkerName }))
  );

  // The card faces are rendered here, on the server, and handed to the deck
  // as props. The deck owns the throwing, the order and the undo; it does
  // not own the evidence.
  const cases: DeckCase[] = queue.map((d) => {
    const biscuit = biscuitById(d.biscuitId);
    const findings = evidence.get(d.id) ?? [];
    const depth = d.immersionMm ?? d.requestedDepthMm ?? 12;
    const seconds = d.immersionSeconds ?? 0;
    return {
      id: d.id,
      label: `${biscuit?.name ?? d.biscuitId} at ${d.teaTempC.toFixed(0)} degrees`,
      card: (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Link
              href={`/dunk/${d.id}`}
              className="-my-1 inline-flex min-h-6 items-center text-sm hover:text-tea"
            >
              {biscuit?.name ?? d.biscuitId}
              <span className="text-muted"> · {biscuit?.origin}</span>
            </Link>
            <span className="text-xs text-muted">{d.doctrine}</span>
          </div>

          {/* Whose biscuit this is. The dunker already finds out who ruled
              on theirs; until now the ruling went the other way in silence. */}
          <p className="mt-1 text-xs text-muted">
            dunked by{" "}
            <Who
              name={d.dunkerName}
              standing={records.get(d.id)}
              className="text-xs text-ink"
            />
          </p>

          {biscuit ? <p className="mt-1 text-xs text-muted">{biscuit.note}</p> : null}

          <div className="mt-4 sm:flex sm:items-start sm:gap-5">
            <Replay
              biscuit={biscuit ?? null}
              tempC={d.teaTempC}
              depthMm={depth}
              seconds={seconds}
              cupColor={d.cupColor}
              cupText={d.cupText}
            />
            <div className="mt-3 flex-1 sm:mt-0">
              {/* The three that decide it, each read against its own range
                  rather than as a bare figure. Never the outcome: the
                  withheld finding is withheld for a reason, and a gauge is
                  a new way to leak it. */}
              <Gauges tempC={d.teaTempC} depthMm={depth} seconds={seconds} />
            </div>
          </div>

          {/* The gauges above are what the ruling turns on. Everything the
              panel measured is still here, one door away, because half the
              audience came for exactly this. Two levels, never three. */}
          <Disclosure
            className="mt-4"
            summary="What the panel measured"
            hint={`All ${findings.length} readings taken off this biscuit. How far the tea climbed is not among them: that is the part you are being asked to judge.`}
          >
            <Panel findings={findings} ledgerWrites={d.ledgerWrites} />
          </Disclosure>
        </>
      ),
    };
  });

  return (
    <>
      <p className="label mt-8">
        Reviewers before you have agreed with the physics{" "}
        <span className="text-tea">
          {accuracy.ruled > 0
            ? `${Math.round((accuracy.agreed / accuracy.ruled) * 100)}% of ${accuracy.ruled} times`
            : "no times yet"}
        </span>
      </p>

      <Deck cases={cases} />
    </>
  );
}
