"use client";

import { useRef } from "react";
import { MOTION, ScrollTrigger, gsap, useGSAP } from "@/lib/gsap";
import { branches } from "@/lib/motion";
import { BISCUIT_SHAPES, CUP_SHAPE, MORPH_ORDER, SHAPE_BOX } from "@/lib/biscuit-shapes";

/**
 * Ten real biscuits, and then the cup.
 *
 * One `<path>` morphs through the whole catalogue and finally into the
 * teacup, which states the premise without a word: these shapes, that cup,
 * obviously you are going to put one in the other.
 *
 * It lives below the fold on purpose. Anything pinned is by definition
 * optional, and the scroll-study literature is consistent that a pinned
 * section is only tolerable when the things above it have already been seen
 * — so the playable cup and both calls to action come first.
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

      // Desktop scrubs it: you drive the morph with the scrollbar, which is
      // the whole appeal. scrub: 1 rather than true, so a dropped frame
      // catches up instead of juddering, and the pin is kept short.
      mm.add(branches.desktop, () => {
        const tl = build(0.35);
        const st = ScrollTrigger.create({
          trigger: root.current,
          start: "top top",
          end: "+=80%",
          pin: true,
          scrub: 1,
          animation: tl,
        });
        return () => {
          st.kill();
          tl.kill();
        };
      });

      // Mobile gets the same timeline, played once on entry. Replaced, not
      // shrunk: a pinned scroll-story on a phone is the pattern that
      // disorients people, and the address bar fights it the whole way.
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
    <section
      ref={root}
      aria-labelledby="morph-heading"
      className="flex min-h-[70dvh] flex-col items-center justify-center border-t border-line px-5 py-16"
    >
      <p className="label">Ten biscuits, one cup</p>
      <h2 id="morph-heading" className="display mt-2 text-center text-act">
        The Apparatus picks. You do not.
      </h2>
      <p className="mt-3 max-w-md text-center text-sm text-muted">
        Rich Tea, Hobnob, Bourbon, Digestive, Parle-G, Marie, Graham Cracker,
        Biscoff, Petit Beurre, Speculoos. Each has its own porosity and its own
        breaking point, and you are given whichever one comes up.
      </p>

      {/* Decoration: the heading above already says it. */}
      <svg
        viewBox={`0 0 ${SHAPE_BOX} ${SHAPE_BOX}`}
        className="mt-8 w-[52vw] max-w-[260px] min-w-[140px]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="morph-crumb" cx="38%" cy="32%" r="78%">
            <stop offset="0%" stopColor="#e2b887" />
            <stop offset="58%" stopColor="#c2924f" />
            <stop offset="100%" stopColor="#8a6430" />
          </radialGradient>
        </defs>
        <path
          data-morph
          d={BISCUIT_SHAPES.digestive}
          fill="url(#morph-crumb)"
          stroke="#5a3516"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Docker holes, so it reads as a biscuit and not a disc. Kept well
            inside r=34 of centre: the smallest silhouette in the set is the
            Rich Tea at r=52, so they never spill during a morph. */}
        <g fill="#8a6430" opacity="0.5">
          {[
            [86, 78], [118, 86], [78, 110], [112, 118], [96, 100], [126, 68],
          ].map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4" />
          ))}
        </g>
        <ellipse cx="82" cy="74" rx="22" ry="14" fill="#fff" opacity="0.1" transform="rotate(-28 82 74)" />
      </svg>
    </section>
  );
}
