"use client";

import { useRef, type ReactNode } from "react";
import Link from "next/link";
import { MOTION, SplitText, gsap, useGSAP } from "@/lib/gsap";
import { branches } from "@/lib/motion";
import { Plate } from "@/components/landing/plate";

/**
 * The first thing anybody sees, and the whole product.
 *
 * A title, a sentence, two doors and a figure, and the figure is a third
 * door. The playable stage that used to sit here has gone to /play: it was
 * fetching a biscuit before the page had arrived and putting a counting
 * number beside a headline nobody had read yet.
 *
 * The biscuit-to-cup morph that used to live here has moved below the fold.
 * It was competing with a real cup for the same attention and pushing both
 * calls to action off a 390px screen, which is the one thing the hero cannot
 * afford to do.
 */
export function Hero({ stats, world }: { stats?: ReactNode; world?: ReactNode }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const heading = root.current?.querySelector("[data-headline]");
      if (!heading) return;

      // Reduced motion: the headline simply is a headline, visible, now.
      mm.add(branches.still, () => {
        gsap.set(heading, { opacity: 1 });
      });

      const run = (splitBy: "words" | "chars") => () => {
        // Word-by-word on mobile: splitting to characters on a heading that
        // already wraps causes a visible reflow mid-tween.
        const split = SplitText.create(heading, {
          type: splitBy,
          autoSplit: true,
          mask: splitBy,
          // The animation MUST be built in here and returned. autoSplit
          // re-splits when the font loads or the width changes, which
          // reverts these elements and makes new ones; a tween created
          // outside would be left animating detached nodes. Returning it
          // lets SplitText revert the old one and carry the progress over.
          onSplit(self) {
            gsap.set(heading, { opacity: 1 });
            return gsap.from(self[splitBy], {
              yPercent: 110,
              duration: MOTION.scene,
              ease: "expo.out",
              stagger: splitBy === "chars" ? 0.025 : 0.08,
            });
          },
        });
        return () => split.revert();
      };

      mm.add(branches.mobile, run("words"));
      mm.add(branches.desktop, run("chars"));

      return () => mm.revert();
    },
    { scope: root }
  );

  return (
    <section
      ref={root}
      // Content-height on purpose. A forced 100dvh hero is the single most
      // common generated-landing-page pattern, and it spends one of the two
      // screenfuls that carry 74% of viewing time on empty space while
      // hiding the fact that the page continues. Letting the next section's
      // top edge show is what tells a reader to keep going.
      className="relative mx-auto max-w-6xl px-5 pt-6 pb-10 md:pt-8"
    >
      {/* Title block, ranged left, as a plate is titled. */}
      <p className="label">One biscuit. One cup of tea.</p>

      <h1
        data-headline
        className="display d-hero mt-1 text-hero opacity-0"
      >
        THE DUNK
      </h1>

      {/* The figure sits beside its specification, not under a centred
          column of it. */}
      <div className="mt-5 grid items-start gap-6 md:mt-6 md:grid-cols-[1fr_minmax(0,22rem)] md:gap-12">
        <div className="order-2 md:order-1">
          <p className="max-w-[42ch] text-lede text-ink">
            A hand swings a biscuit over the tea. Stop it where you dare, then
            pull it out before it falls in.
          </p>

          {/* Two ways on. Unequal in weight but not in size: the judge path
              is half the audience and an unjudged dunk is a dead dunk, so
              the secondary one is lighter, never smaller. */}
          <div className="mt-6 flex max-w-md flex-col gap-2.5 sm:flex-row">
            <Link
              href="/play"
              data-press
              data-magnetic
              className="label flex min-h-14 flex-1 items-center justify-center border border-tea bg-tea/10 px-6 !text-base !tracking-[0.08em] !text-tea transition-colors hover:bg-tea/20"
            >
              Dunk one →
            </Link>
            <Link
              href="/witness"
              data-press
              data-magnetic
              className="label flex min-h-14 flex-1 items-center justify-center border border-edge px-6 !text-base !tracking-[0.08em] !text-ink transition-colors hover:border-tea hover:bg-tea/10"
            >
              Be the judge →
            </Link>
          </div>

          <p className="mt-4 text-small text-muted">
            Free, no sign-up, works on a phone. Takes about twenty seconds.
          </p>

          {/* The ledger, abbreviated, filling the dead corner under the
              doors. Proof that other people have been here already, which
              is the one argument for pressing a button that the copy above
              cannot make for itself. */}
          {stats}
        </div>

        <div className="order-1 w-full md:order-2">
          <Plate />
          <p className="fig mt-3">Fig. 1. The apparatus</p>
        </div>
      </div>

      {/* Fig. 2, in its own room.
          It spent one revision bottom-anchored behind the copy, which cost
          the hero no height and made a mess of everything it sat behind:
          arcs crossing the doors, dots under the numerals. A map you have
          to read around is not a map. It gets its own band now, and the
          block above gave up the height to pay for it. */}
      {world}
    </section>
  );
}
