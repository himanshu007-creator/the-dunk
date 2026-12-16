"use client";

import { useRef } from "react";
import { MOTION, gsap, useGSAP } from "@/lib/gsap";

/**
 * A number that counts up once, when it is scrolled into view.
 *
 * The final value is rendered server-side as the element's text, so a crawler,
 * a reader with reduced motion and anyone without JS all see the real figure.
 * The animation only ever overwrites it on the way to the same place.
 */
export function CountUp({
  value,
  decimals = 0,
  suffix = "",
  className,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}) {
  const el = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const node = el.current;
      if (!node) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const counter = { n: 0 };
      gsap.to(counter, {
        n: value,
        duration: 1.1,
        ease: MOTION.arrive,
        onUpdate: () => {
          node.textContent = counter.n.toFixed(decimals) + suffix;
        },
        scrollTrigger: { trigger: node, start: "top 90%", once: true },
      });
    },
    { dependencies: [value, decimals, suffix] }
  );

  return (
    <span ref={el} className={className}>
      {value.toFixed(decimals)}
      {suffix}
    </span>
  );
}
