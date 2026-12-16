import { Suspense } from "react";
import Link from "next/link";
import { Refresh } from "@/app/refresh";
import { Verdict } from "./verdict";
import { awaitingWitness, findingsForMany, reviewerAccuracy } from "@/db/queries";
import { biscuitById } from "@/lib/washburn";

export default function WitnessPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="text-lg tracking-[0.2em] text-tea">THE REVIEW BENCH</h1>
      <p className="mt-2 text-sm text-muted">
        Somebody held a biscuit under their tea and let go. Whether it survived
        is an empirical claim, and the Apparatus will not settle it alone — so
        you will. Each ruling resumes a run parked at{" "}
        <code className="text-steam">step.waitForEvent</code> and scores the
        doctrine that produced it, hours after the variant was chosen.
      </p>
      <p className="mt-3 text-sm text-ink">
        You are shown what the panel found. You are not shown what the Apparatus
        concluded. You can be wrong, and if you are, the dunker will be told.
      </p>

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

      <div className="mt-3 space-y-px">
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
                  <Link href={`/dunk/${d.id}`} className="text-sm hover:text-tea">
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

                <p className="label mt-4">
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
