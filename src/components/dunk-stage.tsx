"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MOTION, gsap, useGSAP } from "@/lib/gsap";
import { usePress } from "@/lib/motion";
import {
  LIFTED_ROTATION,
  SWING,
  Teacup,
  depthAtRotation,
  guideYFor,
  rotationForDepth,
  type CupPhase,
} from "@/components/teacup";
import { CupCustomiser, type Cup, DEFAULT_CUP_STATE, loadCup, saveCup } from "@/components/cup-customiser";
import { previewDunk, requestDunk } from "@/app/actions";
import {
  BISCUITS,
  DEPTH_MAX_MM,
  DEPTH_MIN_MM,
  criticalSoakMm,
  soakedMm,
  type Biscuit,
} from "@/lib/washburn";

/** The event schema accepts 0.5–12 s. Hold longer and it is still 12. */
const MIN_S = 0.5;
const MAX_S = 12;

/**
 * The Apparatus pours the tea, and never says how hot.
 *
 * You read it off the steam — more wisps, brighter and faster, means hotter,
 * and hotter tea is thinner tea that wicks into a biscuit faster. Giving the
 * number away would turn a judgement call into arithmetic; withholding it is
 * what makes two dunks at the same depth land differently.
 */
const POUR_MIN_C = 58;
const POUR_MAX_C = 96;

type Phase = "aiming" | "descending" | "soaking" | "lifting" | "sent";

/**
 * The act, in two taps.
 *
 * A translucent forearm swings the biscuit up and down over the tea. Tap once
 * and the swing freezes: wherever it stopped is how deep the hand will go, and
 * the timer starts the moment the biscuit touches the tea. Tap again and the
 * hand lifts it out.
 *
 * The skill is entirely in *when* you tap, which is what makes this a
 * fairground game rather than a form. Everything the machine does with the
 * result is hidden until somebody asks to see it.
 */
export function DunkStage() {
  const router = useRouter();
  const stage = useRef<HTMLDivElement>(null);
  usePress("button", stage);

  const [biscuit, setBiscuit] = useState<Biscuit | null>(null);
  const [tempC, setTempC] = useState(POUR_MIN_C);
  const [cup, setCup] = useState<Cup>(DEFAULT_CUP_STATE);
  const [phase, setPhase] = useState<Phase>("aiming");
  const [depthMm, setDepthMm] = useState((DEPTH_MIN_MM + DEPTH_MAX_MM) / 2);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [reduced, setReduced] = useState(false);

  /** Live depth under the swinging hand. A ref, so the swing never re-renders. */
  const liveDepth = useRef(depthMm);
  const swing = useRef<gsap.core.Tween | null>(null);
  const enteredAt = useRef(0);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setCup(loadCup());
  }, []);

  // The Apparatus provides the biscuit and pours the tea. Both are chosen
  // after mount so the server and the client cannot disagree, and the pause
  // reads as the machine deciding rather than as a slow page.
  useEffect(() => {
    const t = setTimeout(() => {
      setBiscuit(BISCUITS[Math.floor(Math.random() * BISCUITS.length)]);
      setTempC(POUR_MIN_C + Math.random() * (POUR_MAX_C - POUR_MIN_C));
    }, 700);
    return () => clearTimeout(t);
  }, []);

  // DAY 8 — one event per nudge of a control. Inngest collapses the burst.
  useEffect(() => {
    if (!biscuit) return;
    const t = setTimeout(() => {
      void previewDunk({
        biscuitId: biscuit.id,
        teaTempC: tempC,
        seconds: 3,
        immersionMm: depthMm,
      }).catch(() => undefined);
    }, 150);
    return () => clearTimeout(t);
  }, [biscuit, tempC, depthMm]);

  // --- the swing ----------------------------------------------------------
  useGSAP(
    () => {
      if (!biscuit || reduced || phase !== "aiming") return;

      const root = stage.current;
      const arm = root?.querySelector("[data-arm]");
      const readout = root?.querySelector("[data-depth-readout]");
      const guideLine = root?.querySelector("[data-guide-line]");
      const guideLabel = root?.querySelector("[data-guide-label]");
      if (!arm) return;

      const state = { deg: SWING.top };
      swing.current = gsap.to(state, {
        deg: SWING.bottom,
        duration: 1.5,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        onUpdate: () => {
          gsap.set(arm, { rotation: state.deg });
          const mm = depthAtRotation(state.deg);
          liveDepth.current = mm;
          if (readout) readout.textContent = `${mm.toFixed(1)} mm`;

          // The guide has to agree with the readout, so it is driven from the
          // same number on the same frame rather than from React state that
          // only settles when the dunker taps.
          const y = guideYFor(mm);
          if (guideLine) gsap.set(guideLine, { attr: { y1: y, y2: y } });
          if (guideLabel) {
            gsap.set(guideLabel, { attr: { y: y + 15 } });
            guideLabel.textContent = `${mm.toFixed(0)} mm`;
          }
        },
      });

      return () => {
        swing.current?.kill();
        swing.current = null;
      };
    },
    { dependencies: [biscuit?.id, reduced, phase], scope: stage }
  );

  const startSoaking = useCallback(() => {
    enteredAt.current = performance.now();
    setPhase("soaking");
    ticker.current = setInterval(
      () => setElapsed((performance.now() - enteredAt.current) / 1000),
      100
    );
  }, []);

  /** Tap one: freeze the swing, lower the hand, start the clock on entry. */
  const lock = useCallback(() => {
    if (phase !== "aiming" || !biscuit) return;
    setError(null);

    const mm = reduced ? depthMm : liveDepth.current;
    setDepthMm(mm);
    swing.current?.kill();
    swing.current = null;
    setPhase("descending");

    const arm = stage.current?.querySelector("[data-arm]");
    if (!arm || reduced) {
      startSoaking();
      return;
    }
    gsap.to(arm, {
      rotation: rotationForDepth(mm),
      duration: 0.55,
      ease: MOTION.arrive,
      onComplete: startSoaking,
    });
  }, [phase, biscuit, reduced, depthMm, startSoaking]);

  /** Tap two: lift it out, and live with whatever that was. */
  const lift = useCallback(() => {
    if (phase !== "soaking" || !biscuit) return;
    if (ticker.current) clearInterval(ticker.current);

    const seconds = Math.min(
      MAX_S,
      Math.max(MIN_S, (performance.now() - enteredAt.current) / 1000)
    );
    setElapsed(seconds);
    setPhase("lifting");

    const arm = stage.current?.querySelector("[data-arm]");
    if (arm && !reduced) {
      gsap.to(arm, { rotation: LIFTED_ROTATION, duration: 0.5, ease: "back.out(1.2)" });
    }

    void (async () => {
      try {
        const id = await requestDunk({
          biscuitId: biscuit.id,
          teaTempC: tempC,
          requestedSeconds: Number(seconds.toFixed(2)),
          requestedDepthMm: Number(depthMm.toFixed(2)),
          ...(cup.color ? { cupColor: cup.color } : {}),
          ...(cup.text ? { cupText: cup.text } : {}),
        });
        setPhase("sent");
        router.push(`/dunk/${id}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "The Apparatus declined.");
        setPhase("aiming");
        setElapsed(0);
      }
    })();
  }, [phase, biscuit, tempC, depthMm, cup, reduced, router]);

  useEffect(() => () => {
    if (ticker.current) clearInterval(ticker.current);
  }, []);

  // Space or Enter does whatever the one button does, so the whole act is
  // operable without a pointer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.code !== "Enter") return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (phase === "aiming") lock();
      else if (phase === "soaking") lift();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, lock, lift]);

  const soak = biscuit
    ? soakedMm(biscuit, tempC, Math.max(elapsed, 0.001), depthMm) / criticalSoakMm(biscuit)
    : 0;

  const cupPhase: CupPhase =
    phase === "aiming" ? "ready" : phase === "soaking" ? "dunking" : "locked";

  const busy = phase === "lifting" || phase === "sent";

  return (
    <div ref={stage} className="flex w-full flex-col items-center">
      <div className="relative w-full max-w-[380px]">
        <Teacup
          biscuit={biscuit}
          tempC={tempC}
          phase={cupPhase}
          soak={soak}
          showArm
          guideMm={phase === "aiming" && !reduced ? depthMm : null}
          timerSeconds={phase === "soaking" || phase === "lifting" ? elapsed : null}
          cupColor={cup.color}
          cupText={cup.text}
          className="w-full select-none"
        />
      </div>

      {/* One control, whose job changes with the state of the biscuit. */}
      <button
        type="button"
        onClick={phase === "aiming" ? lock : phase === "soaking" ? lift : undefined}
        disabled={!biscuit || phase === "descending" || busy}
        className="mt-4 w-full max-w-sm touch-none select-none border border-tea bg-tea/10 py-5 text-sm tracking-[0.25em] text-tea transition-colors hover:bg-tea/20 active:bg-tea/30 disabled:opacity-40"
      >
        {!biscuit
          ? "FINDING YOU A BISCUIT…"
          : phase === "aiming"
            ? "TAP TO DUNK IT"
            : phase === "descending"
              ? "GOING IN…"
              : phase === "soaking"
                ? "TAP TO LIFT IT OUT"
                : "LIFTING…"}
      </button>

      <p className="mt-3 min-h-10 max-w-sm text-center text-sm text-muted" aria-live="polite">
        {error ? (
          <span className="text-lost">{error}</span>
        ) : !biscuit ? (
          <span className="steeping">The Apparatus is choosing a biscuit for you.</span>
        ) : phase === "aiming" ? (
          <>
            The hand is swinging. Tap when it is as deep as you dare —{" "}
            <span data-depth-readout className="text-tea">
              {depthMm.toFixed(1)} mm
            </span>
          </>
        ) : phase === "soaking" ? (
          "It is in the tea. Every moment costs it something."
        ) : (
          "Done. Nothing can be adjusted now."
        )}
      </p>

      {/* Reduced motion gets the same two decisions without the swing. */}
      {reduced && phase === "aiming" ? (
        <div className="mt-5 w-full max-w-sm">
          <div className="flex items-baseline justify-between">
            <label className="label" htmlFor="depth">
              How deep
            </label>
            <span className="text-sm text-tea">{depthMm.toFixed(1)} mm</span>
          </div>
          <input
            id="depth"
            type="range"
            min={DEPTH_MIN_MM}
            max={DEPTH_MAX_MM}
            step={0.5}
            value={depthMm}
            onChange={(e) => setDepthMm(Number(e.target.value))}
            className="mt-3"
          />
        </div>
      ) : null}

      {/* No thermometer. You get the steam, and that is the game. */}
      <div className="mt-8 w-full max-w-sm border-t border-line pt-6">
        <p className="label">How hot is it</p>
        <p className="mt-2 text-sm text-muted">
          Nobody will tell you. Count the steam before you commit — more of it,
          brighter and faster, means hotter tea, and hot tea is thin tea that
          soaks into a biscuit far quicker than it looks like it should.
        </p>
      </div>

      <CupCustomiser
        cup={cup}
        onChange={(next) => {
          setCup(next);
          saveCup(next);
        }}
        disabled={phase !== "aiming"}
      />
    </div>
  );
}
