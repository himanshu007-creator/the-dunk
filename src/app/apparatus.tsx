"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { previewDunk, requestDunk } from "./actions";
import {
  BISCUITS,
  DOCTRINE_LABEL,
  criticalSoakMm,
  safeDunkSeconds,
  soakedMm,
  type Doctrine,
} from "@/lib/washburn";

const DOCTRINES: Doctrine[] = ["fisher", "plunge"];

export function Apparatus() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [biscuitId, setBiscuitId] = useState("digestive");
  const [teaTempC, setTeaTempC] = useState(82);
  const [seconds, setSeconds] = useState(3);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const biscuit = BISCUITS.find((b) => b.id === biscuitId)!;
  const critical = criticalSoakMm(biscuit);

  // Day 8. One event per nudge; Inngest collapses the burst into one preview.
  useEffect(() => {
    const t = setTimeout(() => {
      void previewDunk({ biscuitId, teaTempC, seconds, doctrine: "fisher" }).catch(() => undefined);
    }, 150);
    return () => clearTimeout(t);
  }, [biscuitId, teaTempC, seconds]);

  const dunk = () =>
    start(async () => {
      setError(null);
      try {
        const id = await requestDunk({
          biscuitId,
          teaTempC,
          requestedSeconds: seconds,
          dunkerName: name.trim() || undefined,
        });
        router.push(`/dunk/${id}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "The Apparatus declined.");
      }
    });

  return (
    <div className="panel p-5">
      <div className="grid gap-6 md:grid-cols-[1.1fr_1fr]">
        <div className="space-y-5">
          <div>
            <label className="label" htmlFor="biscuit">
              Specimen
            </label>
            <select
              id="biscuit"
              value={biscuitId}
              onChange={(e) => setBiscuitId(e.target.value)}
              className="mt-2 w-full border border-line bg-void px-3 py-2 text-sm text-ink outline-none focus:border-tea"
            >
              {BISCUITS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-muted">{biscuit.note}</p>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <label className="label" htmlFor="temp">
                Tea temperature
              </label>
              <span className="text-sm text-tea">{teaTempC.toFixed(0)} °C</span>
            </div>
            <input
              id="temp"
              type="range"
              min={10}
              max={120}
              step={1}
              value={teaTempC}
              onChange={(e) => setTeaTempC(Number(e.target.value))}
              className="mt-3"
            />
            <p className="mt-2 text-xs text-muted">
              {teaTempC > 100
                ? "Above 100 °C this is not tea. It is steam, and you have invented something new."
                : teaTempC < 40
                  ? "Below 40 °C this is not tea. It is a souvenir."
                  : "Hotter tea is thinner tea, and thinner tea wicks faster."}
            </p>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <label className="label" htmlFor="seconds">
                Intended immersion
              </label>
              <span className="text-sm text-tea">{seconds.toFixed(1)} s</span>
            </div>
            <input
              id="seconds"
              type="range"
              min={0.5}
              max={12}
              step={0.1}
              value={seconds}
              onChange={(e) => setSeconds(Number(e.target.value))}
              className="mt-3"
            />
            <p className="mt-2 text-xs text-muted">
              Your call, your biscuit. The doctrine decides whether you get away with it.
            </p>
          </div>

          <div>
            <label className="label" htmlFor="name">
              Dunker (optional)
            </label>
            <input
              id="name"
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              placeholder="anonymous"
              className="mt-2 w-full border border-line bg-void px-3 py-2 text-sm text-ink outline-none placeholder:text-muted/60 focus:border-tea"
            />
          </div>
        </div>

        <div className="space-y-4">
          <p className="label">Predicted, before the Apparatus is told anything</p>
          <div className="space-y-3">
            {DOCTRINES.map((d) => {
              const safe = safeDunkSeconds(biscuit, teaTempC, d);
              const soak = soakedMm(biscuit, teaTempC, seconds, d);
              const doomed = soak >= critical;
              return (
                <div key={d} className="border border-line p-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm">{DOCTRINE_LABEL[d]}</span>
                    <span className={doomed ? "text-lost text-xs" : "text-survived text-xs"}>
                      {doomed ? "FAILS" : "HOLDS"}
                    </span>
                  </div>
                  <div className="mt-2 h-1 bg-line">
                    <div
                      className={doomed ? "h-1 bg-lost" : "h-1 bg-survived"}
                      style={{ width: `${Math.min(100, (soak / critical) * 100).toFixed(1)}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-muted">
                    {soak.toFixed(1)} mm soaked of {critical.toFixed(1)} mm allowed ·{" "}
                    {safe > 0 ? `${safe.toFixed(2)} s survivable` : "cannot be attempted at all"}
                  </p>
                </div>
              );
            })}
          </div>

          <button
            onClick={dunk}
            disabled={pending}
            className="w-full border border-tea bg-tea/10 py-4 text-sm tracking-[0.3em] text-tea transition hover:bg-tea/20 disabled:opacity-40"
          >
            {pending ? "LOWERING…" : "DUNK"}
          </button>
          {error ? <p className="text-xs text-lost">{error}</p> : null}
          <p className="text-xs text-muted">
            The doctrine is chosen for you, 50/50, by Day 12&apos;s experiment. You do not get
            to pick which way your biscuit goes in.
          </p>
        </div>
      </div>
    </div>
  );
}
