"use client";

import { useRef } from "react";
import { ScrollTrigger, gsap, useGSAP } from "@/lib/gsap";
import { branches } from "@/lib/motion";
import { BISCUIT_SHAPES, CUP_SHAPE, MORPH_ORDER, SHAPE_BOX } from "@/lib/biscuit-shapes";
import { BISCUITS } from "@/lib/washburn";

/**
 * FIG. 2 — the catalogue, and the cup it is going into.
 *
 * One `<path>` morphs through all ten biscuits and finally into the
 * teacup, which states the premise without a word.
 *
 * There is no GSAP pin here, deliberately. A pin reserves empty scroll
 * distance, and at 1440x900 this section used to hold one small biscuit in
 * roughly 1,550px of nothing — the "illusion of completeness", where
 * readers assume the page has ended. Instead the figure is `position:
 * sticky` and the scroll distance is the schedule's own height: the morph
 * is driven by content that actually exists. That also sidesteps WebKit
 * 266835, where dvh and ScrollTrigger pinning fight on iOS.
 *
 * Everything is vector: sharp on a 390px phone and on a 4K display for the
 * same ~3KB of path data, at one interpolated attribute per frame rather
 * than a video decode.
 */
export function Morph() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const shape = root.current?.querySelector("[data-morph]");
      if (!shape) return;

      // Reduced motion: a biscuit is simply a biscuit. Nothing is hidden
      // waiting for a trigger it will never get.
      mm.add(branches.still, () => {
        gsap.set(shape, { attr: { d: BISCUIT_SHAPES.digestive } });
      });

      /** The whole catalogue, then the punchline, as one timeline. */
      const build = (hold: number) => {
        const tl = gsap.timeline({ paused: true, defaults: { ease: "power1.inOut" } });
        for (const id of MORPH_ORDER.slice(1)) {
          tl.to(shape, { morphSVG: BISCUIT_SHAPES[id], duration: 0.5 }, `+=${hold}`);
        }
        tl.to(shape, { morphSVG: CUP_SHAPE, duration: 0.9 }, `+=${hold}`);
        return tl;
      };

      // Desktop scrubs it against the schedule beside it. scrub: 1 rather
      // than true, so a dropped frame catches up instead of juddering.
      mm.add(branches.desktop, () => {
        const tl = build(0.35);
        const st = ScrollTrigger.create({
          trigger: root.current,
          start: "top 60%",
          end: "bottom 85%",
          scrub: 1,
          animation: tl,
        });
        return () => {
          st.kill();
          tl.kill();
        };
      });

      // Mobile plays it once on entry. Replaced, not shrunk: a scrubbed
      // scroll-story on a phone is the pattern that disorients people.
      mm.add(branches.mobile, () => {
        const tl = build(0.5);
        const st = ScrollTrigger.create({
          trigger: root.current,
          start: "top 70%",
          once: true,
          onEnter: () => tl.play(),
        });
        return () => {
          st.kill();
          tl.kill();
        };
      });

      return () => mm.revert();
    },
    { scope: root }
  );

  return (
    <section ref={root} aria-labelledby="morph-heading" className="rule-double sheet py-16">
      <div className="wide">
        <p className="label">Ten biscuits, one cup</p>
        <h2 id="morph-heading" data-split className="display d-act mt-1 text-act">
          The Apparatus picks. You do not.
        </h2>
        <p className="mt-4 max-w-[46ch] text-muted">
          Each has its own porosity and its own breaking point, and you are
          given whichever one comes up. These are the numbers the machine
          actually runs on.
        </p>
      </div>

      {/* Figure left, schedule right. The figure sticks; the schedule is
          what you scroll, so no empty distance is reserved anywhere. */}
      <div className="wide mt-10 grid gap-10 md:grid-cols-[minmax(0,22rem)_1fr] md:gap-14">
        <div className="md:sticky md:top-24 md:self-start">
          <div className="plate flex aspect-square items-center justify-center p-8">
            <svg
              viewBox={`0 0 ${SHAPE_BOX} ${SHAPE_BOX}`}
              className="h-full w-full"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="morph-crumb" cx="38%" cy="32%" r="78%">
                  <stop offset="0%" stopColor="var(--art-crumb)" />
                  <stop offset="58%" stopColor="var(--art-crumb-dark)" />
                  <stop offset="100%" stopColor="var(--art-crumb-dark)" />
                </radialGradient>
              </defs>
              <path
                data-morph
                d={BISCUIT_SHAPES.digestive}
                fill="url(#morph-crumb)"
                stroke="var(--art-ink)"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {/* Docker holes, so it reads as a biscuit and not a disc. Kept
                  well inside r=34 of centre: the smallest silhouette in the
                  set is the Rich Tea at r=52, so they never spill mid-morph. */}
              <g fill="var(--art-ink)" opacity="0.34">
                {[
                  [86, 78], [118, 86], [78, 110], [112, 118], [96, 100], [126, 68],
                ].map(([cx, cy]) => (
                  <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4" />
                ))}
              </g>
            </svg>
          </div>
          <p className="fig mt-3">Fig. 2 — the catalogue, morphing to the vessel</p>
        </div>

        {/* The schedule. Real numbers from src/lib/washburn.ts, which is the
            same table the physics reads at run time. */}
        <ol className="tnum text-small">
          {BISCUITS.map((b, i) => (
            <li
              key={b.id}
              className="rule-dotted grid grid-cols-[1.75rem_1fr_auto] items-baseline gap-x-3 py-2.5"
            >
              <span className="fig">{String(i + 1).padStart(2, "0")}</span>
              <span>
                <span className="text-base text-ink">{b.name}</span>
                <span className="ml-2 text-muted">{b.origin}</span>
                <span className="mt-0.5 block max-w-[48ch] text-muted">{b.note}</span>
              </span>
              <span className="font-mono text-micro whitespace-nowrap text-muted">
                {b.poreUm.toFixed(1)} µm · {b.thicknessMm} mm
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
