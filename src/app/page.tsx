import { Suspense } from "react";
import Link from "next/link";
import { Apparatus } from "./apparatus";
import { recentDunks, reviewerAccuracy, tally } from "@/db/queries";
import { biscuitById } from "@/lib/washburn";

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl px-5 pb-10 pt-6">
      <Apparatus />

      <Suspense fallback={<p className="label steeping mt-12">reading the ledger…</p>}>
        <Ledger />
      </Suspense>
    </main>
  );
}

async function Ledger() {
  const [counts, accuracy, recent] = await Promise.all([
    tally(),
    reviewerAccuracy(),
    recentDunks(6),
  ]);

  const stats: [string, string][] = [
    ["dunks attempted", String(counts.attempted)],
    ["biscuits lost", String(counts.lost)],
    ["measurements", String(counts.measurements)],
    ["ledger writes", String(counts.ledgerWrites)],
    [
      "reviewers correct",
      accuracy.ruled > 0 ? `${Math.round((accuracy.agreed / accuracy.ruled) * 100)}%` : "—",
    ],
    ["strangers consulted", String(accuracy.ruled)],
  ];

  return (
    <section className="mt-14">
      <div className="grid grid-cols-2 gap-px bg-line md:grid-cols-3">
        {stats.map(([label, value]) => (
          <div key={label} className="bg-void p-4">
            <p className="label">{label}</p>
            <p className="mt-1 text-xl text-tea">{value}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">
        Twelve measurements per dunk, committed in three writes. Strangers are
        scored against the physics, and the physics does not care who is offended.
      </p>

      <p className="label mt-10">Recent dunks</p>
      <ul className="mt-3 divide-y divide-line border border-line">
        {recent.length === 0 ? (
          <li className="p-4 text-sm text-muted">Nothing has been dunked yet.</li>
        ) : (
          recent.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-4 p-3 text-sm">
              <Link href={`/dunk/${d.id}`} className="truncate hover:text-tea">
                {biscuitById(d.biscuitId)?.name ?? d.biscuitId} · {d.teaTempC.toFixed(0)} °C
                {d.doctrine ? ` · ${d.doctrine}` : ""}
              </Link>
              <span
                className={
                  d.predictedSurvival === false
                    ? "text-lost text-xs"
                    : d.predictedSurvival === true
                      ? "text-survived text-xs"
                      : "text-muted text-xs"
                }
              >
                {d.predictedSurvival === null ? d.status : d.predictedSurvival ? "held" : "lost"}
              </span>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
