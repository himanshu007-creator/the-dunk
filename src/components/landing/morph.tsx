"use client";

import { useRef } from "react";
import { ScrollTrigger, gsap, useGSAP } from "@/lib/gsap";
import { branches } from "@/lib/motion";
import { BISCUIT_SHAPES, CUP_SHAPE, MORPH_ORDER, SHAPE_BOX } from "@/lib/biscuit-shapes";
import { BISCUITS } from "@/lib/washburn";
import { crumbOf } from "@/components/teacup";
import { MARKS } from "./biscuit-marks";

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

      const host = root.current;
      if (!host) return;
      const mark = (i: number) => host.querySelector(`[data-mark="${i}"]`);
      // MORPH_ORDER and BISCUITS are deliberately different orders -- the
      // morph is sequenced so each silhouette flows into the next, the
      // schedule is sequenced for reading. Indexing one with the other
      // highlights the wrong row, which is a lie about what you are seeing.
      const row = (id: string) => host.querySelector(`[data-row="${id}"]`);
      const read = (i: number) => {
        const id = MORPH_ORDER[i];
        BISCUITS.forEach((b) => row(b.id)?.toggleAttribute("data-reading", b.id === id));
      };
      const stop = (n: 0 | 1 | 2) => host.querySelector(`[data-stop="${n}"]`);

      /** Put the figure and the schedule on the same biscuit. */
      const show = (i: number) => {
        const id = MORPH_ORDER[i]!;
        const { body, edge } = crumbOf(id);
        gsap.set(stop(0), { attr: { "stop-color": body } });
        gsap.set(stop(1), { attr: { "stop-color": body } });
        gsap.set(stop(2), { attr: { "stop-color": edge } });
        MORPH_ORDER.forEach((_, j) => gsap.set(mark(j), { opacity: j === i ? 1 : 0 }));
        read(i);
      };

      // Reduced motion: a biscuit is simply a biscuit. Nothing is hidden
      // waiting for a trigger it will never get.
      mm.add(branches.still, () => {
        gsap.set(shape, { attr: { d: BISCUIT_SHAPES.digestive } });
        show(0);
      });

      /** The whole catalogue, then the punchline, as one timeline.
          Each step carries three things besides the outline: the crumb's own
          colour, its own markings, and which row of the schedule is being
          read. A Bourbon that morphs into an Oreo while staying the colour
          of a Digestive is the reason this figure used to read as one
          biscuit shown ten times. */
      const build = (hold: number) => {
        const tl = gsap.timeline({ paused: true, defaults: { ease: "power1.inOut" } });
        show(0);
        // A lead-in, so the first biscuit in the schedule is actually on
        // screen for a moment. Without it the timeline steps off the
        // Digestive while the sticky figure is still sliding into place,
        // and row one is highlighted only while nobody can see the figure.
        tl.to({}, { duration: 1.1 });
        MORPH_ORDER.slice(1).forEach((id, k) => {
          const i = k + 1;
          const { body, edge } = crumbOf(id);
          const at = `+=${hold}`;
          tl.to(shape, { morphSVG: BISCUIT_SHAPES[id], duration: 0.5 }, at);
          tl.to(stop(0), { attr: { "stop-color": body }, duration: 0.5 }, "<");
          tl.to(stop(1), { attr: { "stop-color": body }, duration: 0.5 }, "<");
          tl.to(stop(2), { attr: { "stop-color": edge }, duration: 0.5 }, "<");
          // The markings cross under the morph rather than through it: a
          // Bourbon's lettering has no business being visible on an Oreo.
          tl.to(mark(i - 1), { opacity: 0, duration: 0.18 }, "<");
          tl.to(mark(i), { opacity: 1, duration: 0.22 }, "<+=0.28");
          tl.call(() => read(i), undefined, "<");
        });
        // Into the cup, and no biscuit's markings survive that.
        tl.to(shape, { morphSVG: CUP_SHAPE, duration: 0.9 }, `+=${hold}`);
        tl.to(mark(MORPH_ORDER.length - 1), { opacity: 0, duration: 0.3 }, "<");
        return tl;
      };

      // Desktop scrubs it against the schedule beside it. scrub: 1 rather
      // than true, so a dropped frame catches up instead of juddering.
      mm.add(branches.desktop, () => {
        const tl = build(0.35);
        const st = ScrollTrigger.create({
          trigger: root.current,
          // 'top 35%', not 'top 60%': at 60% the first two steps of the
          // catalogue fired while the sticky figure was still sliding up
          // into place, so the Parle-G and the Hobnob went past before the
          // figure had settled anywhere a reader could look at it.
          start: "top 35%",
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
      <div className="wide mt-10 grid min-w-0 gap-10 md:grid-cols-[minmax(0,22rem)_1fr] md:gap-14">
        {/* min-w-0 on both columns. A grid item's automatic minimum is its
            min-content, and the schedule's rows set a floor of about 306px:
            at 320 that pushed this `wide` column to a right edge of 358 and
            gave the landing page a horizontal scrollbar on a 320px phone. */}
        <div className="min-w-0 md:sticky md:top-24 md:self-start">
          <div className="plate flex aspect-square items-center justify-center p-8">
            <svg
              viewBox={`0 0 ${SHAPE_BOX} ${SHAPE_BOX}`}
              className="h-full w-full"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="morph-crumb" cx="38%" cy="32%" r="78%">
                  <stop data-stop="0" offset="0%" stopColor="#c89a5e" />
                  <stop data-stop="1" offset="58%" stopColor="#c89a5e" />
                  <stop data-stop="2" offset="100%" stopColor="#a97c45" />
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
              {/* Each biscuit's own markings, stacked and crossfaded. Three
                  of the ten carry no docker holes at all, which is most of
                  why they used to look alike. */}
              {MORPH_ORDER.map((id, i) => (
                <g key={id} data-mark={i} opacity={i === 0 ? 1 : 0}>
                  {MARKS[id]}
                </g>
              ))}
            </svg>
          </div>
          <p className="fig mt-3">Fig. 2. The catalogue, morphing to the vessel</p>
        </div>

        {/* The schedule. Real numbers from src/lib/washburn.ts, which is the
            same table the physics reads at run time. */}
        <ol className="tnum min-w-0 text-small">
          {BISCUITS.map((b, i) => (
            <li
              key={b.id}
              data-row={b.id}
              className="rule-dotted grid grid-cols-[1.75rem_1fr_auto] items-baseline gap-x-3 py-2.5 transition-opacity duration-300 data-reading:opacity-100 [&:not([data-reading])]:opacity-55"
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
