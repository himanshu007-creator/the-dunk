"use client";

import { useRef } from "react";
import Link from "next/link";
import { MOTION, SplitText, gsap, useGSAP } from "@/lib/gsap";
import { branches } from "@/lib/motion";
import { BISCUIT_SHAPES, CUP_SHAPE, MORPH_ORDER, SHAPE_BOX } from "@/lib/biscuit-shapes";

/**
 * The first thing anybody sees.
 *
 * One `<path>` morphs through all ten real biscuits and then into the teacup,
 * which says what the site is without a word of explanation: these shapes, that
 * cup, obviously you are going to put one in the other.
 *
 * Everything is vector, so it is sharp on a 390px phone and on a 4K display for
 * the same ~3KB of path data, and the morph costs one interpolated attribute
 * per frame rather than a video decode.
 */
export function Hero() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const shape = root.current?.querySelector("[data-morph]");
      const heading = root.current?.querySelector("[data-headline]");

      // Reduced motion: the biscuit simply is a biscuit, the headline simply
      // is a headline. Nothing is hidden waiting for a trigger.
      mm.add(branches.still, () => {
        if (shape) gsap.set(shape, { attr: { d: BISCUIT_SHAPES.digestive } });
        if (heading) gsap.set(heading, { opacity: 1 });
      });

      const run = (hold: number, splitBy: "words" | "chars") => () => {
        if (heading) {
          // Word-by-word on mobile: splitting to characters on a heading that
          // already wraps to three lines causes a visible reflow mid-tween.
          const split = SplitText.create(heading, {
            type: splitBy,
            autoSplit: true,
            mask: splitBy,
          });
          gsap.set(heading, { opacity: 1 });
          gsap.from(split[splitBy], {
            yPercent: 110,
            duration: MOTION.scene,
            ease: "expo.out",
            stagger: splitBy === "chars" ? 0.025 : 0.08,
          });
        }

        if (!shape) return;

        // Each biscuit holds, then becomes the next one. The cup arrives last
        // and holds longest, because it is the punchline.
        const tl = gsap.timeline({ repeat: -1, defaults: { ease: "power1.inOut" } });
        for (const id of MORPH_ORDER.slice(1)) {
          tl.to(shape, { morphSVG: BISCUIT_SHAPES[id], duration: 0.5 }, `+=${hold}`);
        }
        tl.to(shape, { morphSVG: CUP_SHAPE, duration: 0.7 }, `+=${hold}`)
          .to(shape, { morphSVG: BISCUIT_SHAPES.digestive, duration: 0.7 }, `+=${hold * 3}`);
        return () => tl.kill();
      };

      mm.add(branches.mobile, run(0.9, "words"));
      mm.add(branches.desktop, run(0.55, "chars"));

      return () => mm.revert();
    },
    { scope: root }
  );

  return (
    <section
      ref={root}
      className="relative flex min-h-[calc(100dvh-3.5rem)] flex-col items-center justify-center px-5 py-12"
    >
      {/* The morph. aria-hidden because it is decoration; the heading says it. */}
      <svg
        viewBox={`0 0 ${SHAPE_BOX} ${SHAPE_BOX}`}
        className="w-[44vw] max-w-[215px] min-w-[130px]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="hero-crumb" cx="38%" cy="32%" r="78%">
            <stop offset="0%" stopColor="#e2b887" />
            <stop offset="58%" stopColor="#c2924f" />
            <stop offset="100%" stopColor="#8a6430" />
          </radialGradient>
        </defs>
        <path
          data-morph
          d={BISCUIT_SHAPES.digestive}
          fill="url(#hero-crumb)"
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

      <p className="label mt-6">One biscuit. One cup of tea.</p>

      <h1
        data-headline
        className="display mt-2 text-center text-hero leading-[0.92] opacity-0"
      >
        THE DUNK
      </h1>

      <p className="mt-3 max-w-md text-center text-lede text-muted">
        A hand swings a biscuit over your tea. Stop it where you dare, then pull
        it out before it falls in.
      </p>

      {/* Two ways in, equal weight: do it, or judge somebody who did. */}
      <div className="mt-7 flex w-full max-w-md flex-col gap-3 sm:flex-row">
        <Link
          href="/play"
          className="flex-1 border border-tea bg-tea/15 px-6 py-4 text-center text-sm tracking-[0.2em] text-tea transition-colors hover:bg-tea/25"
        >
          TRY IT OUT →
        </Link>
        <Link
          href="/witness"
          data-press
          className="flex-1 border border-edge px-6 py-4 text-center text-sm tracking-[0.2em] text-ink transition-colors hover:border-tea hover:bg-tea/10"
        >
          BE THE JUDGE →
        </Link>
      </div>

      <p className="mt-6 text-xs text-muted">
        Free, no sign-up, works on a phone. Takes about twenty seconds.
      </p>
    </section>
  );
}
