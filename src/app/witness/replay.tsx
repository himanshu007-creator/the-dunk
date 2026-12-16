"use client";

import { useRef, useState } from "react";
import {
  DEFAULT_CUP,
  LIFTED_ROTATION,
  Teacup,
  rotationForDepth,
} from "@/components/teacup";
import { MOTION, gsap, useGSAP } from "@/lib/gsap";
import type { Biscuit } from "@/lib/washburn";

/**
 * The dunk, replayed exactly as the dunker performed it.
 *
 * Judging a row of numbers is filling in a form. Watching the thing happen —
 * their cup, in their colour, with their text, their biscuit, lowered to the
 * depth they chose and held for the seconds they held it — is a decision.
 *
 * What it deliberately does NOT show is the soak. How far the tea climbed is
 * precisely the thing the reviewer is being asked to infer, so the crumb
 * stays dry here however long it was under. The replay is the *action*; the
 * consequence is the question.
 */
export function Replay({
  biscuit,
  tempC,
  depthMm,
  seconds,
  cupColor,
  cupText,
}: {
  biscuit: Biscuit | null;
  tempC: number;
  depthMm: number;
  seconds: number;
  cupColor: string | null;
  cupText: string | null;
}) {
  const root = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const [runs, setRuns] = useState(0);
  const [reduced, setReduced] = useState(false);

  useGSAP(
    () => {
      const host = root.current;
      if (!host || !biscuit) return;

      const isReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setReduced(isReduced);

      const arm = host.querySelector("[data-arm]");
      const wrists = host.querySelectorAll("[data-wrist]");
      const clock = host.querySelector("[data-timer]");
      if (!arm) return;

      const down = rotationForDepth(depthMm);

      // Reduced motion gets the end of the story, not the story: the biscuit
      // at the depth it reached, with the duration stated rather than ticked.
      if (isReduced) {
        gsap.set(arm, { rotation: down });
        gsap.set(wrists, { rotation: -down });
        if (clock) clock.textContent = `${seconds.toFixed(1)}s`;
        return;
      }

      gsap.set(arm, { rotation: LIFTED_ROTATION });
      gsap.set(wrists, { rotation: -LIFTED_ROTATION });
      if (clock) clock.textContent = "0.0s";

      const held = { t: 0 };
      const t = gsap.timeline({ paused: true });

      // In, on the minimum-jerk curve a real arm follows, wrist trailing.
      t.to(arm, { rotation: down, duration: 0.8, ease: MOTION.reach }, 0.35);
      t.to(wrists, { rotation: -down, duration: 0.85, ease: MOTION.reach }, 0.35 + MOTION.wristLag);

      // Held under, for exactly as long as they held it, clock running.
      t.to(
        held,
        {
          t: seconds,
          duration: seconds,
          ease: "none",
          onUpdate: () => {
            if (clock) clock.textContent = `${held.t.toFixed(1)}s`;
          },
        },
        ">"
      );

      // And out.
      t.to(arm, { rotation: LIFTED_ROTATION, duration: 0.62, ease: MOTION.reach }, ">");
      t.to(wrists, { rotation: -LIFTED_ROTATION, duration: 0.66, ease: MOTION.reach }, "<" + MOTION.wristLag);

      tl.current = t;

      // Play when it comes into view, once, and never while off-screen —
      // a queue of these all ticking at once is the cheapest way to make a
      // page feel slow.
      const io = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            t.play(0);
            io.disconnect();
          }
        },
        { threshold: 0.45 }
      );
      io.observe(host);
      return () => io.disconnect();
    },
    { dependencies: [biscuit?.id, depthMm, seconds], scope: root }
  );

  return (
    <div ref={root} className="flex flex-col items-center">
      <Teacup
        biscuit={biscuit}
        tempC={tempC}
        phase="dunking"
        soak={0}
        showArm
        timerSeconds={0}
        cupColor={cupColor ?? DEFAULT_CUP}
        {...(cupText ? { cupText } : {})}
        className="w-full max-w-[220px] select-none"
      />
      {reduced ? (
        <p className="mt-1 text-xs text-muted">
          Held at {depthMm.toFixed(0)} mm for {seconds.toFixed(1)} s.
        </p>
      ) : (
        <button
          type="button"
          onClick={() => {
            tl.current?.play(0);
            setRuns((n) => n + 1);
          }}
          className="mt-1 min-h-11 px-3 text-xs text-muted transition-colors hover:text-tea"
        >
          {runs === 0 ? "Watch it again" : `Watched ${runs + 1}×`}
        </button>
      )}
    </div>
  );
}
