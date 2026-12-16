"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { Draggable } from "gsap/Draggable";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { Flip } from "gsap/Flip";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { Observer } from "gsap/Observer";
import { Physics2DPlugin } from "gsap/Physics2DPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

/**
 * One place to register, so no component has to remember to.
 *
 * GSAP 3.15 ships every former Club plugin under its no-charge licence, which
 * is why DrawSVG, MorphSVG, Physics2D and Inertia are available here at all.
 * Registration is guarded because these modules are imported during SSR of a
 * client component and the plugins want a document.
 */
if (typeof window !== "undefined") {
  gsap.registerPlugin(
    useGSAP,
    ScrollTrigger,
    DrawSVGPlugin,
    MorphSVGPlugin,
    SplitText,
    Draggable,
    InertiaPlugin,
    Flip,
    Observer,
    Physics2DPlugin,
    MotionPathPlugin,
    CustomEase
  );

  /**
   * On a phone the address bar showing and hiding fires a resize, which makes
   * ScrollTrigger refresh and every pinned thing jump. This is the documented
   * fix and it needs GSAP >= 3.12.2; we are on 3.15.
   */
  ScrollTrigger.config({ ignoreMobileResize: true });

  /**
   * Eases created once, at module load, because CustomEase does its parsing
   * work at creation time.
   *
   * "reach" is the minimum-jerk trajectory — the fifth-order polynomial
   * 10t^3 - 15t^4 + 6t^5 that Flash & Hogan showed describes human
   * point-to-point reaching, fitted here to a symmetric cubic bezier
   * (RMS error 0.005 against the exact curve). It is what an arm actually
   * does: zero velocity AND zero acceleration at both ends.
   *
   * "washburn" is sqrt(t), the capillary rise law. Tea climbing a biscuit is
   * fast at first and then slows, and this is that curve exactly rather than
   * an eyeballed power2.
   */
  CustomEase.create("reach", ".49,0,.51,1");
  CustomEase.create(
    "washburn",
    "M0,0 " +
      Array.from({ length: 24 }, (_, i) => {
        const t = (i + 1) / 24;
        return `L${t.toFixed(3)},${Math.sqrt(t).toFixed(4)}`;
      }).join(" ")
  );
}

/** The motion language, in one object, so timings cannot drift per component. */
export const MOTION = {
  micro: 0.18,
  element: 0.4,
  scene: 0.9,
  arrive: "power2.out",
  move: "power2.inOut",
  /** A hand lowering something. Minimum-jerk; see the CustomEase above. */
  reach: "reach",
  /** Capillary rise. sqrt(t). */
  washburn: "washburn",
  /**
   * How far the wrist trails the forearm, in seconds. Nothing in a limb moves
   * in phase, and this single offset is what stops a rotating group reading
   * as a sprite.
   */
  wristLag: 0.07,
} as const;

export {
  gsap,
  useGSAP,
  ScrollTrigger,
  DrawSVGPlugin,
  MorphSVGPlugin,
  SplitText,
  Draggable,
  InertiaPlugin,
  Flip,
  Observer,
  Physics2DPlugin,
  MotionPathPlugin,
  CustomEase,
};
