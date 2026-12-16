"use client";

import { ScrollTrigger, SplitText, gsap, useGSAP } from "@/lib/gsap";
import { branches } from "@/lib/motion";

/**
 * The two interactions that belong to the whole document rather than to one
 * component: press feedback on every control, and a magnetic pull on the
 * two primary calls to action.
 *
 * Mounted once in the layout. The press handler is delegated from
 * document, so a control rendered later — a verdict button, a new swatch —
 * gets it with no extra wiring.
 */
export function Interactions() {
  useGSAP(() => {
    const still = window.matchMedia(branches.still).matches;
    const SELECTOR = "button, a[data-press], [data-press]";

    // --- Press. Asymmetric on purpose: fast in, springy out. A press and a
    // release that share one duration and one ease is what reads as
    // machine-made. 90ms down, 340ms up with about 4% overshoot, both
    // inside the 100-400ms band feedback has to land in. overwrite:"auto",
    // or a fast double-tap stacks tweens on the same element.
    const down = (e: Event) => {
      const el = (e.target as HTMLElement | null)?.closest(SELECTOR);
      if (el) gsap.to(el, { scale: 0.96, duration: 0.09, ease: "power2.out", overwrite: "auto" });
    };
    const up = (e: Event) => {
      const el = (e.target as HTMLElement | null)?.closest(SELECTOR);
      if (el) gsap.to(el, { scale: 1, duration: 0.34, ease: "back.out(2.6)", overwrite: "auto" });
    };

    if (!still) {
      document.addEventListener("pointerdown", down);
      document.addEventListener("pointerup", up);
      document.addEventListener("pointercancel", up);
    }

    // --- Magnetic pull, on the two hero calls to action and nothing else.
    // Played out when every link does it; still reads as craft when exactly
    // the primary actions do, because it says these two are the point.
    const cleanups: (() => void)[] = [];
    const fine = window.matchMedia("(pointer: fine)").matches;

    if (fine && !still) {
      for (const el of document.querySelectorAll<HTMLElement>("[data-magnetic]")) {
        // quickTo, not gsap.to: it binds to one numeric property and skips
        // unit conversion, relative values, function values and plugin
        // parsing, which is the whole cost inside a pointermove handler.
        const xTo = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" });
        const yTo = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });

        const move = (e: PointerEvent) => {
          const r = el.getBoundingClientRect();
          // 0.28 of the offset. Small enough that the hit target can never
          // slide out from under the pointer, which is how this effect
          // usually goes wrong.
          xTo((e.clientX - (r.left + r.width / 2)) * 0.28);
          yTo((e.clientY - (r.top + r.height / 2)) * 0.28);
        };
        const leave = () => {
          gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1, 0.3)" });
        };

        // Deliberately pointer-only. Keyboard focus must not move the
        // element: a control that slides away from the caret is worse than
        // no effect at all.
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerleave", leave);
        cleanups.push(() => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerleave", leave);
          gsap.set(el, { x: 0, y: 0 });
        });
      }
    }

    // --- Line-mask reveal, on act headings only.
    //
    // The hero already does this and then nothing else on the site did, so
    // the one good typographic moment read as an accident. Promoted to the
    // act headings and NOWHERE else: animating body text makes people wait
    // to read, which is the one scroll-animation misuse every usability
    // source agrees on.
    const splits: SplitText[] = [];
    if (!still) {
      for (const h of document.querySelectorAll<HTMLElement>("[data-split]")) {
        // A heading containing a link cannot be split safely: aria:"auto"
        // puts aria-hidden on the generated pieces and the nested
        // semantics are lost. Leave those alone.
        if (h.querySelector("a, button")) continue;

        splits.push(
          SplitText.create(h, {
            type: "lines",
            mask: "lines",
            autoSplit: true,
            // The tween MUST be built here and returned. autoSplit
            // re-splits on font load and on resize, reverting these
            // elements for new ones; anything created outside would be
            // left animating detached nodes.
            onSplit(self) {
              return gsap.from(self.lines, {
                yPercent: 108,
                duration: 0.8,
                ease: "expo.out",
                stagger: 0.07,
                scrollTrigger: { trigger: h, start: "top 85%", once: true },
              });
            },
          })
        );
      }
      ScrollTrigger.refresh();
    }

    return () => {
      splits.forEach((s) => s.revert());
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
      cleanups.forEach((fn) => fn());
    };
  });

  return null;
}
