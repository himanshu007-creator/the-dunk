import { Suspense } from "react";
import Link from "next/link";
import { Refresh } from "@/app/refresh";
import { Verdict } from "./verdict";
import { awaitingWitness } from "@/db/queries";
import { biscuitById } from "@/lib/washburn";

export default function WitnessPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <h1 className="text-lg tracking-[0.2em] text-tea">THE WITNESS</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Structural integrity is an empirical claim, so someone has to look. Each ruling resumes
        a run that has been parked at <code className="text-steam">step.waitForEvent</code> and,
        hours after the fact, scores the doctrine that produced it.
      </p>
      <Suspense fallback={<p className="label steeping mt-8">looking for unobserved biscuits…</p>}>
        <Queue />
      </Suspense>
    </main>
  );
}

async function Queue() {
  const queue = await awaitingWitness();
  return (
    <>
      <Refresh everyMs={5000} />
      <ul className="mt-6 divide-y divide-line border border-line">
        {queue.length === 0 ? (
          <li className="p-4 text-sm text-muted">
            Nothing is waiting. Every biscuit has been observed.
          </li>
        ) : (
          queue.map((d) => (
            <li key={d.id} className="space-y-3 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <Link href={`/dunk/${d.id}`} className="hover:text-tea">
                  {biscuitById(d.biscuitId)?.name ?? d.biscuitId} · {d.teaTempC.toFixed(0)} °C ·{" "}
                  {d.doctrine} · {d.immersionSeconds?.toFixed(2) ?? "?"} s
                </Link>
                <span className="text-xs text-muted">
                  {d.soakedMm?.toFixed(1) ?? "?"} mm soaked / {d.criticalMm?.toFixed(1) ?? "?"} mm
                  allowed
                </span>
              </div>
              <Verdict dunkId={d.id} />
            </li>
          ))
        )}
      </ul>
    </>
  );
}
