"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Teacup, type CupPhase } from "@/components/teacup";
import { previewDunk, requestDunk } from "./actions";
import {
  BISCUITS,
  criticalSoakMm,
  soakedMm,
  type Biscuit,
} from "@/lib/washburn";

/** The event schema accepts 0.5–12 s. Hold longer and it is still 12. */
const MIN_S = 0.5;
const MAX_S = 12;

export function Apparatus() {
  const router = useRouter();
  const [, start] = useTransition();

  const [biscuit, setBiscuit] = useState<Biscuit | null>(null);
  const [tempC, setTempC] = useState(82);
  const [phase, setPhase] = useState<CupPhase | "sending">("ready");
  const [held, setHeld] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const startedAt = useRef(0);
  const frame = useRef(0);

  // The Apparatus provides the biscuit. Chosen after mount, so the server and
  // the client cannot disagree about which one — and the pause reads as the
  // machine making up its mind.
  useEffect(() => {
    const t = setTimeout(
      () => setBiscuit(BISCUITS[Math.floor(Math.random() * BISCUITS.length)]),
      700
    );
    return () => clearTimeout(t);
  }, []);

  // DAY 8 — one event per nudge of the kettle. Inngest collapses the burst.
  useEffect(() => {
    if (!biscuit) return;
    const t = setTimeout(() => {
      void previewDunk({
        biscuitId: biscuit.id,
        teaTempC: tempC,
        seconds: 3,
        doctrine: "fisher",
      }).catch(() => undefined);
    }, 150);
    return () => clearTimeout(t);
  }, [biscuit, tempC]);

  const begin = useCallback(() => {
    if (phase !== "ready" || !biscuit) return;
    setError(null);
    setPhase("dunking");
    startedAt.current = performance.now();
    const tick = () => {
      setHeld((performance.now() - startedAt.current) / 1000);
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [phase, biscuit]);

  const release = useCallback(() => {
    if (phase !== "dunking" || !biscuit) return;
    cancelAnimationFrame(frame.current);

    const seconds = Math.min(
      MAX_S,
      Math.max(MIN_S, (performance.now() - startedAt.current) / 1000)
    );
    setHeld(seconds);
    setPhase("locked");

    start(async () => {
      try {
        const id = await requestDunk({
          biscuitId: biscuit.id,
          teaTempC: tempC,
          requestedSeconds: Number(seconds.toFixed(2)),
        });
        router.push(`/dunk/${id}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "The Apparatus declined.");
        setPhase("ready");
        setHeld(0);
      }
    });
  }, [phase, biscuit, tempC, router]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // Hold Space, for anyone not using a pointer.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        begin();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        release();
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [begin, release]);

  // Visual only, and deliberately indicative rather than exact: the doctrine
  // has not been drawn yet, so this reads the shallow entry.
  const soak = biscuit
    ? soakedMm(biscuit, tempC, Math.max(held, 0.001), "fisher") /
      criticalSoakMm(biscuit)
    : 0;

  const cupPhase: CupPhase = phase === "sending" ? "locked" : (phase as CupPhase);
  const locked = phase === "locked" || phase === "sending";

  return (
    <div className="flex flex-col items-center">
      <Teacup
        biscuit={biscuit}
        tempC={tempC}
        phase={cupPhase}
        soak={soak}
        className="w-full max-w-[380px] select-none"
      />

      {/* The specimen, named. */}
      <div className="h-16 text-center">
        <AnimatePresence mode="wait">
          {biscuit ? (
            <motion.div
              key={biscuit.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <p className="text-sm text-ink">
                {biscuit.name}
                <span className="text-muted"> · {biscuit.origin}</span>
              </p>
              <p className="mt-1 max-w-sm text-xs text-muted">{biscuit.note}</p>
            </motion.div>
          ) : (
            <motion.p
              key="choosing"
              className="label steeping"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              the apparatus is choosing a biscuit…
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* The kettle. */}
      <div className="mt-2 w-full max-w-sm">
        <div className="flex items-baseline justify-between">
          <label className="label" htmlFor="kettle">
            Kettle
          </label>
          <span className="text-sm text-tea">{tempC} °C</span>
        </div>
        <input
          id="kettle"
          type="range"
          min={10}
          max={120}
          step={1}
          value={tempC}
          disabled={locked}
          onChange={(e) => setTempC(Number(e.target.value))}
          className="mt-3 disabled:opacity-40"
        />
        <p className="mt-2 h-8 text-xs text-muted">
          {tempC > 100
            ? "Above 100 °C this is not tea. It is steam, and you have invented something new."
            : tempC < 40
              ? "Below 40 °C this is not tea. It is a souvenir."
              : "Hotter tea is thinner tea, and thinner tea wicks faster."}
        </p>
      </div>

      {/* The act. */}
      <button
        type="button"
        disabled={!biscuit || locked}
        onPointerDown={begin}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        onContextMenu={(e) => e.preventDefault()}
        className="mt-4 w-full max-w-sm touch-none select-none border border-tea bg-tea/10 py-5 text-sm tracking-[0.3em] text-tea transition hover:bg-tea/20 active:bg-tea/30 disabled:opacity-40"
      >
        {phase === "dunking"
          ? `${held.toFixed(1)} s — LET GO`
          : locked
            ? "COMMITTED"
            : "HOLD TO DUNK"}
      </button>

      <p className="mt-3 h-8 max-w-sm text-center text-xs text-muted">
        {error ? (
          <span className="text-lost">{error}</span>
        ) : locked ? (
          "The biscuit has left your hand. Nothing can be adjusted now."
        ) : (
          "Hold the button, or the space bar. Let go and you are committed — the doctrine is drawn for you, 50/50, and you do not get to pick."
        )}
      </p>
    </div>
  );
}
