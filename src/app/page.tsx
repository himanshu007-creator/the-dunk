import { Suspense } from "react";
import Link from "next/link";
import { Apparatus } from "./apparatus";
import { recentDunks, tally } from "@/db/queries";
import { biscuitById } from "@/lib/washburn";

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <h1 className="text-2xl tracking-[0.2em] text-ink">THE DUNK</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        One biscuit. Twelve primitives. No second chances. Dunking a biscuit in tea, routed
        through every durable primitive Inngest has, and settled by a stranger.
      </p>

      <div className="mt-8">
        <Apparatus />
      </div>

      <Suspense fallback={<p className="label mt-10 steeping">reading the ledger…</p>}>
        <Ledger />
      </Suspense>
    </main>
  );
}

async function Ledger() {
  const [counts, recent] = await Promise.all([tally(), recentDunks(8)]);

  return (
    <section className="mt-10">
      <div className="grid grid-cols-2 gap-px bg-line md:grid-cols-4">
        {[
          ["dunks attempted", counts.attempted],
          ["biscuits lost", counts.lost],
          ["measurements", counts.measurements],
          ["ledger writes", counts.ledgerWrites],
        ].map(([label, value]) => (
          <div key={String(label)} className="bg-void p-4">
            <p className="label">{label}</p>
            <p className="mt-1 text-xl text-tea">{String(value)}</p>
          </div>
        ))}
      </div>

      <p className="label mt-8">Recent dunks</p>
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
                  d.verdict === "lost"
                    ? "text-lost text-xs"
                    : d.verdict === "survived"
                      ? "text-survived text-xs"
                      : "text-muted text-xs"
                }
              >
                {d.verdict ?? d.status}
              </span>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
