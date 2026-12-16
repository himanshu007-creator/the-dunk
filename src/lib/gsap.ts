"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

/**
 * One place to register, so no component has to remember to.
 *
 * GSAP 3.15 ships every former Club plugin under its no-charge licence, which
 * is why DrawSVG and MorphSVG are available here at all. Registration is
 * guarded because these modules are imported during SSR of a client component
 * and the plugins want a document.
 */
if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger, DrawSVGPlugin, MorphSVGPlugin, SplitText);
}

/** The motion language, in one object, so timings cannot drift per component. */
export const MOTION = {
  micro: 0.18,
  element: 0.4,
  scene: 0.9,
  arrive: "power2.out",
  move: "power2.inOut",
} as const;

export { gsap, useGSAP, ScrollTrigger, DrawSVGPlugin, MorphSVGPlugin, SplitText };
