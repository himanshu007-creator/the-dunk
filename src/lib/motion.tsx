"use client";

import { useRef } from "react";
import { MOTION, ScrollTrigger, gsap, useGSAP } from "@/lib/gsap";

/**
 * The motion language, in one hook.
 *
 * Every animated section on the site goes through this, because two bugs in
 * this project came from hand-rolling the same `matchMedia` branching per
 * component and getting it subtly wrong each time:
 *
 *  1. A reduced-motion branch ran `gsap.from(..., { scrollTrigger })` whose
 *     trigger never fired, leaving twelve cards stranded at opacity 0 forever.
 *  2. A ScrollTrigger `pin` measured a `w-max` track and got zero travel.
 *
 * So the contract here is deliberately narrow: reduced motion **sets** the
 * final state and never tweens toward it, and nothing below 768px is ever
 * pinned. If a component needs something this hook cannot express, it should
 * still take its media branching from `branches()` rather than inventing it.
 */

/** Matches the Tailwind `md` breakpoint, so CSS and JS agree on "mobile". */
export const MOBILE = "(max-width: 767px)";
export const DESKTOP = "(min-width: 768px)";
const STILL = "(prefers-reduced-motion: reduce)";
const MOVING = "(prefers-reduced-motion: no-preference)";

export const branches = {
  still: STILL,
  mobile: `${MOBILE} and ${MOVING}`,
  desktop: `${DESKTOP} and ${MOVING}`,
} as const;

type RevealOptions = {
  /** Children to stagger. Defaults to the element's direct children. */
  items?: string;
  /** How far each item travels on the way in. */
  y?: number;
  /** Seconds between items. */
  stagger?: number;
  /** Where in the viewport the reveal fires. */
  start?: string;
  /** Run once on mount instead of on scroll — for above-the-fold content. */
  onMount?: boolean;
};

/**
 * Fade-and-rise a group of elements, once, as they arrive.
 *
 * Returns a ref to put on the container. Items start visible in the markup and
 * are hidden by `gsap.set` inside the animating branches only, which is the
 * inverse of the usual pattern and the whole point: if JavaScript never runs,
 * or motion is reduced, or a trigger misfires, the content is simply there.
 */
export function useReveal({
  items = ":scope > *",
  y = 24,
  stagger = 0.08,
  start = "top 82%",
  onMount = false,
}: RevealOptions = {}) {
  const scope = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const targets = Array.from(root.querySelectorAll(items));
      if (targets.length === 0) return;

      const mm = gsap.matchMedia();

      // Reduced motion: assert the final state and stop. No tweens, no
      // triggers, nothing that can fail to fire.
      mm.add(STILL, () => {
        gsap.set(targets, { opacity: 1, y: 0, clearProps: "filter" });
      });

      const animate = (distance: number) => () => {
        gsap.set(targets, { opacity: 0, y: distance });
        gsap.to(targets, {
          opacity: 1,
          y: 0,
          duration: MOTION.element,
          ease: MOTION.arrive,
          stagger,
          ...(onMount
            ? { delay: 0.1 }
            : { scrollTrigger: { trigger: root, start, once: true } }),
        });
      };

      // Shorter travel on a phone: a 24px rise reads as a jolt on a 390px
      // viewport where the whole card is only a few hundred pixels tall.
      mm.add(branches.mobile, animate(Math.min(y, 14)));
      mm.add(branches.desktop, animate(y));

      return () => mm.revert();
    },
    { scope, dependencies: [items, y, stagger, start, onMount] }
  );

  return scope;
}

/**
 * `useReveal` as a wrapper, for the common case of a plain container.
 *
 * Deliberately not polymorphic over the element type: React's ref typing for a
 * generic `as` prop costs more in type gymnastics than it saves, and anything
 * that genuinely needs to be a `<ul>` can call `useReveal()` directly.
 */
export function Reveal({
  children,
  className = "",
  ...options
}: RevealOptions & { children: React.ReactNode; className?: string }) {
  const ref = useReveal(options);
  return (
    <div ref={ref as React.RefObject<HTMLDivElement>} className={className}>
      {children}
    </div>
  );
}

/**
 * The press microinteraction, applied once to a whole subtree.
 *
 * Delegated from a single container listener rather than bound per button, so
 * buttons that appear later — a verdict control, a new swatch — get it without
 * re-running an effect. Respects reduced motion by simply not binding.
 */
export function usePress(
  selector = "button, a[data-press]",
  /** Attach to an element you already hold a ref to, instead of a new one. */
  existing?: React.RefObject<HTMLElement | null>
) {
  const own = useRef<HTMLElement>(null);
  const scope = existing ?? own;

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      if (window.matchMedia(STILL).matches) return;

      // Asymmetric on purpose: fast in, springy out. A press and release
      // that share one duration and one ease is what reads as machine-made.
      // 90ms down, 340ms up with ~4% overshoot; both sit inside the
      // 100-400ms band that feedback has to land in to feel immediate.
      // overwrite:"auto" or a fast double-tap stacks tweens on one element.
      const down = (e: Event) => {
        const el = (e.target as HTMLElement | null)?.closest(selector);
        if (el) gsap.to(el, { scale: 0.96, duration: 0.09, ease: "power2.out", overwrite: "auto" });
      };
      const up = (e: Event) => {
        const el = (e.target as HTMLElement | null)?.closest(selector);
        if (el) gsap.to(el, { scale: 1, duration: 0.34, ease: "back.out(2.6)", overwrite: "auto" });
      };

      root.addEventListener("pointerdown", down);
      root.addEventListener("pointerup", up);
      root.addEventListener("pointercancel", up);
      root.addEventListener("pointerleave", up, true);

      return () => {
        root.removeEventListener("pointerdown", down);
        root.removeEventListener("pointerup", up);
        root.removeEventListener("pointercancel", up);
        root.removeEventListener("pointerleave", up, true);
      };
    },
    { scope }
  );

  return scope;
}

/**
 * A collapsed <details> measures zero height, so any ScrollTrigger below one
 * is positioned against a document that is about to change size. Refreshing on
 * toggle is the whole fix.
 */
export function refreshOnToggle(el: HTMLDetailsElement | null) {
  if (!el) return undefined;
  const onToggle = () => ScrollTrigger.refresh();
  el.addEventListener("toggle", onToggle);
  return () => el.removeEventListener("toggle", onToggle);
}
