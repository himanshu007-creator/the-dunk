import { Suspense } from "react";
import { Refresh } from "@/app/refresh";
import { Interventions } from "./buttons";
import { findingsFor, oneDunk } from "@/db/queries";
import { biscuitById } from "@/lib/washburn";
import { TWELVE } from "@/lib/twelve";

const SETTLED = new Set(["survived", "lost", "unobserved", "refused", "cancelled"]);

export default function DunkPage({ params }: PageProps<"/dunk/[id]">) {
  // `params` is runtime data: awaiting it above the boundary would stop Next
  // from prerendering the shell at all. The promise goes down, not the value.
  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <p className="label">Dunk record</p>
      <Suspense fallback={<p className="label steeping mt-8">opening the record…</p>}>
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
        <h1 className="mt-1 break-all text-lg text-tea">{id}</h1>
        <Refresh everyMs={2000} />
        <p className="mt-8 text-sm text-muted steeping">
          The Apparatus has been told. Waiting for it to open the record…
        </p>
      </>
    );
  }

  const settled = SETTLED.has(dunk.status) || Boolean(dunk.verdict);
  const findings = await findingsFor(id);
  const biscuit = biscuitById(dunk.biscuitId);

  return (
    <>
      <h1 className="mt-1 break-all text-lg text-tea">{id}</h1>
      <Refresh stop={settled} />

      <dl className="mt-6 grid grid-cols-2 gap-px border border-line bg-line md:grid-cols-4">
        {[
          ["specimen", biscuit?.name ?? dunk.biscuitId],
          ["tea", `${dunk.teaTempC.toFixed(0)} °C`],
          ["doctrine", dunk.doctrine ?? "not yet chosen"],
          ["immersion", dunk.immersionSeconds ? `${dunk.immersionSeconds.toFixed(2)} s` : "—"],
          ["soaked", dunk.soakedMm ? `${dunk.soakedMm.toFixed(1)} mm` : "—"],
          ["limit", dunk.criticalMm ? `${dunk.criticalMm.toFixed(1)} mm` : "—"],
          ["measurements", `${dunk.measurements}`],
          ["ledger writes", `${dunk.ledgerWrites}`],
        ].map(([k, v]) => (
          <div key={k} className="bg-void p-3">
            <dt className="label">{k}</dt>
            <dd className="mt-1 text-sm">{v}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-6 text-sm">
        <span className="label">status </span>
        <span
          className={
            dunk.verdict === "lost"
              ? "text-lost"
              : dunk.verdict === "survived"
                ? "text-survived"
                : "text-tea"
          }
        >
          {dunk.verdict ?? dunk.status}
          {!settled ? " …" : ""}
        </span>
      </p>
      {dunk.failureReason ? <p className="mt-2 text-sm text-lost">{dunk.failureReason}</p> : null}
      {dunk.narration ? (
        <blockquote className="panel mt-4 p-4 text-sm italic">
          &ldquo;{dunk.narration}&rdquo;
          <span className="label not-italic"> — the kettle</span>
        </blockquote>
      ) : null}

      {!settled ? (
        <div className="mt-6">
          <Interventions dunkId={dunk.id} />
        </div>
      ) : null}

      <p className="label mt-10">The twelve, as performed</p>
      <ol className="mt-3 divide-y divide-line border border-line text-sm">
        {TWELVE.map((rung) => (
          <li key={rung.day} className="p-3">
            <div className="flex items-baseline gap-3">
              <span className="text-xs text-muted">Day {rung.day}</span>
              <a className="text-tea hover:underline" href={rung.doc}>
                {rung.primitive}
              </a>
            </div>
            <p className="mt-1 text-muted">{rung.gag}</p>
            <code className="mt-1 block overflow-x-auto text-xs text-steam">{rung.config}</code>
          </li>
        ))}
      </ol>

      <p className="label mt-10">Panel findings ({findings.length}/12)</p>
      <ul className="mt-3 divide-y divide-line border border-line text-sm">
        {findings.length === 0 ? (
          <li className="p-3 text-muted">The panel has not reported.</li>
        ) : (
          findings.map((f) => (
            <li key={f.id} className="flex items-baseline justify-between gap-4 p-3">
              <span>
                <span className="text-muted">{f.property}</span> — {f.finding}
              </span>
              <span className="text-xs text-tea">{f.value.toFixed(2)}</span>
            </li>
          ))
        )}
      </ul>
    </>
  );
}
