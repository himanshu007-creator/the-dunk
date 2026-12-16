"use client";

import { useRef, useState } from "react";
import { MOTION, ScrollTrigger, gsap, useGSAP } from "@/lib/gsap";

/**
 * The evidence, arriving rather than appearing.
 *
 * A card that drops a replay, twelve numbers and two buttons on screen at
 * once is a form. Handed the same material in order — watch what they did,
 * then read what was measured, then rule — it becomes a scene, and the
 * ruling is a decision rather than a reflex.
 *
 * Discrete steps, never scrubbed: scroll-scrubbed text is text a reader
 * misses, and this is the part they must actually read.
 */
export function Beats({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState(false);

  useGSAP(
    () => {
      const host = root.current;
      if (!host) return;

      const groups = host.querySelectorAll<HTMLElement>("[data-beat]");
      if (!groups.length) return;

      // Reduced motion gets the whole card at once, with the buttons live
      // immediately. Waiting is itself motion when you did not ask for it.
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(groups, { autoAlpha: 1, y: 0 });
        setArmed(true);
        return;
      }

      gsap.set(groups, { autoAlpha: 0, y: 8 });

      const tl = gsap.timeline({ paused: true, onComplete: () => setArmed(true) });
      tl.to(groups, {
        autoAlpha: 1,
        y: 0,
        duration: MOTION.element,
        ease: MOTION.arrive,
        stagger: 0.55,
      });

      // Only once it is actually on screen, and only once. A queue of these
      // all animating off-screen is the cheapest way to make a page crawl.
      //
      // The trigger is the first beat, NOT this wrapper. The wrapper is
      // `display: contents` so it stays out of the card's layout, which
      // means it generates no box at all: ScrollTrigger measured a
      // zero-size element at the top of the document and fired every card
      // on the page at once, at load.
      const st = ScrollTrigger.create({
        trigger: groups[0],
        start: "top 85%",
        once: true,
        onEnter: () => tl.play(),
      });

      return () => {
        st.kill();
        tl.kill();
      };
    },
    { scope: root }
  );

  return (
    <div ref={root} data-armed={armed ? "true" : "false"} className="contents">
      {children}
    </div>
  );
}
