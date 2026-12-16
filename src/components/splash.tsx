"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ComponentType } from "react";
import { setMuted, unlockSound } from "@/lib/sound";

/**
 * The cold open, and the only honest place to switch sound on.
 *
 * Browsers require a real user gesture before audio can play, and the correct
 * pattern is an explicit interaction rather than scroll position or a timer.
 * So the gate earns its keep twice: it opens the story, and its button press
 * is the gesture that builds the AudioContext.
 *
 * An entry gate costs visitors, so every mitigation is deliberate:
 *   · once per visit, so in-app navigation never sees it twice;
 *   · never for reduced motion, and never during SSR, so a crawler and a
 *     JS-less reader get the page itself;
 *   · Escape dismisses it as readily as the button;
 *   · no focus trap, no fake progress bar, nothing blocking behind it;
 *   · the animation is fetched AFTER paint, so it cannot delay LCP.
 *
 * Sound is off by default and stays off if you dismiss with Escape. Opting in
 * is a press on a button that says so.
 */

const SEEN = "the-dunk:opened";

// lottie-react v3 takes `src` and exports Lottie by name, not as default.
type LottieProps = {
  src: unknown;
  loop?: boolean;
  autoplay?: boolean;
  renderer?: "svg" | "canvas" | "html";
  className?: string;
};

export function Splash() {
  const gate = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<unknown>(null);
  const [Lottie, setLottie] = useState<ComponentType<LottieProps> | null>(null);

  useEffect(() => {
    if (sessionStorage.getItem(SEEN)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      sessionStorage.setItem(SEEN, "1");
      return;
    }
    setOpen(true);

    // After paint, both of these. The gate is usable without either.
    let live = true;
    fetch("/lottie/splash.json")
      .then((r) => r.json())
      .then((j) => live && setData(j))
      .catch(() => {});
    import("lottie-react")
      .then((m) => live && setLottie(() => m.Lottie as unknown as ComponentType<LottieProps>))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const close = useCallback((withSound: boolean) => {
    // unlockSound FIRST and synchronously: this call is inside the click, and
    // an AudioContext built anywhere else is born suspended for good.
    //
    // Then persist the choice. Without this the sound works for the session
    // but nothing is written, so a later load shows the header toggle off
    // while the button they pressed said the opposite.
    if (withSound) {
      unlockSound();
      setMuted(false);
    }
    sessionStorage.setItem(SEEN, "1");
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  /*
   * The page behind goes inert while the gate is up.
   *
   * Shipping without this, I measured Tab walking out of the gate's two
   * buttons and straight into the header links underneath -- focused,
   * invisible, and not clickable, because the overlay is over them. "No
   * focus trap" was meant to keep the gate from feeling hostile, but no trap
   * at all is the more hostile outcome for a keyboard user.
   *
   * inert is the honest version: the browser removes those controls from the
   * tab order and the accessibility tree, so focus simply cycles the two
   * buttons. No trap code, no key interception, and Escape still leaves.
   */
  useEffect(() => {
    if (!open) return;
    const behind = [...document.body.children].filter(
      (el) => el !== gate.current && el instanceof HTMLElement
    ) as HTMLElement[];
    behind.forEach((el) => el.setAttribute("inert", ""));
    return () => behind.forEach((el) => el.removeAttribute("inert"));
  }, [open]);

  if (!open) return null;

  return (
    <div
      ref={gate}
      role="dialog"
      aria-modal="true"
      aria-label="Begin"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-void px-6"
    >
      <div className="h-48 w-48">
        {Lottie && data ? (
          <Lottie src={data} renderer="canvas" loop autoplay className="h-full w-full" />
        ) : null}
      </div>

      <p className="label">A biscuit, and the tea getting in</p>

      <button
        autoFocus
        onClick={() => close(true)}
        className="min-h-14 border border-tea px-8 text-sm tracking-widest text-tea transition-all duration-200 hover:-translate-y-0.5 hover:bg-tea/10"
      >
        BEGIN, WITH SOUND →
      </button>

      <button
        onClick={() => close(false)}
        className="min-h-11 text-xs tracking-widest text-muted underline-offset-4 hover:text-ink hover:underline"
      >
        or go in quietly
      </button>
    </div>
  );
}
