"use client";

import { useRef } from "react";
import Link from "next/link";
import { MOTION, SplitText, gsap, useGSAP } from "@/lib/gsap";
import { branches } from "@/lib/motion";
import { DunkStage } from "@/components/dunk-stage";

/**
 * The first thing anybody sees, and the whole product.
 *
 * Not a preview of the thing, not a video of the thing: the thing, live, one
 * tap from the top of the page. Nobody has to decide to try it — they are
 * already holding it. /play survives as a direct route and carries the cup
 * customiser and the explaining; the hero's only job is to get a hand on it
 * in a single gesture.
 *
 * The biscuit-to-cup morph that used to live here has moved below the fold.
 * It was competing with a real cup for the same attention and pushing both
 * calls to action off a 390px screen, which is the one thing the hero cannot
 * afford to do.
 */
export function Hero() {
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
        });
        gsap.set(heading, { opacity: 1 });
        gsap.from(split[splitBy], {
          yPercent: 110,
          duration: MOTION.scene,
          ease: "expo.out",
          stagger: splitBy === "chars" ? 0.025 : 0.08,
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
      // dvh, not vh: on iOS the address bar eats a vh-sized hero and takes
      // the calls to action with it.
      className="relative flex min-h-[calc(100dvh-3.5rem)] flex-col items-center justify-center px-5 py-6"
    >
      <p className="label">One biscuit. One cup of tea.</p>

      <h1
        data-headline
        className="display mt-2 text-center text-hero leading-[0.92] opacity-0"
      >
        THE DUNK
      </h1>

      <p className="mt-2 max-w-md text-center text-sm text-muted sm:text-lede">
        A hand swings a biscuit over the tea. Stop it where you dare, then pull
        it out before it falls in.
      </p>

      <div className="mt-4 w-full max-w-sm">
        <DunkStage compact />
      </div>

      {/* Two ways on. Unequal in weight but not in size: the judge path is
          half the audience and an unjudged dunk is a dead dunk, so the
          secondary one is lighter, never smaller. */}
      <div className="mt-5 flex w-full max-w-md flex-col gap-2.5 sm:flex-row">
        <Link
          href="/play"
          data-press
          className="flex min-h-14 flex-1 items-center justify-center border border-tea bg-tea/15 px-6 text-sm tracking-[0.2em] text-tea transition-colors hover:bg-tea/25"
        >
          THE FULL BENCH →
        </Link>
        <Link
          href="/witness"
          data-press
          className="flex min-h-14 flex-1 items-center justify-center border border-edge px-6 text-sm tracking-[0.2em] text-ink transition-colors hover:border-tea hover:bg-tea/10"
        >
          BE THE JUDGE →
        </Link>
      </div>

      <p className="mt-4 text-xs text-muted">
        Free, no sign-up, works on a phone. Takes about twenty seconds.
      </p>
    </section>
  );
}
