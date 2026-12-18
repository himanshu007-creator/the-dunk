"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

export type Route = {
  from: { x: number; y: number };
  to: { x: number; y: number };
  label: string;
  trips: number;
};

export type Country = {
  x: number;
  y: number;
  code: string;
  name: string;
  flag: string;
  /** A footnote shown beside the name. Exactly one country has one. */
  note?: string;
  dunkers: number;
  judges: number;
  dunks: number;
  /** 0..1, already square-rooted so area tracks the count. */
  weight: number;
};

/**
 * The map: a dot grid, an arc per route, and a marker per country you can
 * point at.
 *
 * Animated with GSAP rather than the `motion` the usual recipe reaches for.
 * That package is 1.1 MB and this file wants one thing from an animation
 * library -- stroke-dashoffset from full to zero -- which GSAP, already
 * shipped for the hero headline and the dunk stage, does for free.
 *
 * All geometry is computed on the server in the grid's own coordinate
 * space, so nothing here knows what a latitude is.
 */
export function WorldArcs({
  grid,
  width,
  height,
  routes,
  countries,
}: {
  grid: string;
  width: number;
  height: number;
  routes: Route[];
  countries: Country[];
}) {
  const root = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<Country | null>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
          reduced: "(prefers-reduced-motion: reduce)",
        },
        (self) => {
          const arcs = gsap.utils.toArray<SVGPathElement>("[data-arc]");

          // Reduced motion gets the finished picture. The information is the
          // routes; the drawing of them is decoration.
          if (self.conditions?.reduced) {
            gsap.set(arcs, { strokeDashoffset: 0, autoAlpha: 1 });
            return;
          }

          // pathLength={1} normalises every path, so the dash maths is 1 -> 0
          // whatever the arc's real length. Without it a short hop would draw
          // at the same rate as a trans-Pacific one and finish first.
          gsap
            .timeline({ repeat: -1, repeatDelay: 3 })
            .fromTo(
              arcs,
              { strokeDashoffset: 1, autoAlpha: 1 },
              {
                strokeDashoffset: 0,
                duration: 1.7,
                ease: "power2.inOut",
                stagger: { each: 0.09, from: "random" },
              }
            )
            // Hold it drawn. A map permanently mid-draw is never readable.
            .to({}, { duration: 4 })
            .to(arcs, { autoAlpha: 0, duration: 0.8, ease: "power1.in" });
        }
      );

      return () => mm.revert();
    },
    { scope: root, dependencies: [routes.length] }
  );

  return (
    <div className="relative w-full">
      {/* The dot grid. `currentColor` resolves to text-line, so the theme
          drives it and dark needs no second copy. */}
      <div
        className="w-full text-line/60 [&>svg]:h-auto [&>svg]:w-full"
        aria-hidden
        dangerouslySetInnerHTML={{ __html: grid }}
      />

      <svg
        ref={root}
        viewBox={`0 0 ${width} ${height}`}
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label={
          countries.length === 0
            ? "A world map with nowhere marked on it yet."
            : `A world map marking ${countries.length} countries.`
        }
      >
        {routes.map((r, i) => (
          <path
            key={`${r.label}-${i}`}
            data-arc
            d={arcPath(r)}
            fill="none"
            stroke="var(--color-tea)"
            strokeWidth={0.14}
            strokeLinecap="round"
            opacity={0.9}
            pathLength={1}
            style={{ strokeDasharray: 1, strokeDashoffset: 1, visibility: "hidden" }}
          />
        ))}

        {countries.map((c) => {
          const r = 0.34 + c.weight * 0.72;
          const on = active?.code === c.code;
          return (
            <g key={c.code}>
              {/* A ring that only appears on hover, so the resting map is
                  dots and arcs rather than dots, arcs and haloes. */}
              <circle
                cx={c.x}
                cy={c.y}
                r={r + 0.55}
                fill="none"
                stroke="var(--color-tea)"
                strokeWidth={0.12}
                opacity={on ? 0.9 : 0}
                className="transition-opacity duration-150"
              />
              <circle
                cx={c.x}
                cy={c.y}
                r={r}
                fill="var(--color-tea)"
              />
              {/*
                The hit area, not the dot. India's marker is about 1.2 units
                across, which at this scale is 17 px -- fine for a mouse and
                useless for a thumb. A transparent disc three times the size
                makes every country reachable without making the drawn dots
                lie about how busy they are.
              */}
              <circle
                cx={c.x}
                cy={c.y}
                r={Math.max(1.4, r * 2.4)}
                fill="transparent"
                className="cursor-help focus:outline-none"
                tabIndex={0}
                role="button"
                aria-label={describe(c)}
                onMouseEnter={() => setActive(c)}
                onMouseLeave={() => setActive((p) => (p?.code === c.code ? null : p))}
                onFocus={() => setActive(c)}
                onBlur={() => setActive((p) => (p?.code === c.code ? null : p))}
                onClick={() => setActive((p) => (p?.code === c.code ? null : c))}
              />
            </g>
          );
        })}
      </svg>

      {active && (
        <figcaption
          // Positioned in percentages of the map box so it tracks the marker
          // at every width without measuring anything.
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full border border-edge bg-panel/95 px-3 py-2 shadow-lg backdrop-blur-sm"
          style={{
            left: `${clamp((active.x / width) * 100, 14, 86)}%`,
            top: `${Math.max((active.y / height) * 100 - 3, 2)}%`,
          }}
        >
          <p className="flex items-baseline gap-2 whitespace-nowrap">
            <span aria-hidden className="text-base leading-none">{active.flag}</span>
            <span className="label !text-ink">{active.name}</span>
            {active.note && (
              <span className="text-micro text-muted">{active.note}</span>
            )}
          </p>
          <p className="mt-1 whitespace-nowrap text-micro text-muted">
            {active.dunkers} dunker{active.dunkers === 1 ? "" : "s"}
            {" · "}
            {active.judges} judge{active.judges === 1 ? "" : "s"}
          </p>
        </figcaption>
      )}
    </div>
  );
}

function describe(c: Country) {
  return `${c.name}: ${c.dunkers} dunker${c.dunkers === 1 ? "" : "s"}, ${c.judges} judge${
    c.judges === 1 ? "" : "s"
  }`;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * A quadratic bow between two points, lifted perpendicular to the chord
 * rather than straight up.
 *
 * Lifting straight up looks right for east-west routes and wrong for
 * north-south ones, where the arc leans off to one side like a dropped
 * skipping rope. Offsetting along the normal keeps every route symmetrical
 * about its own chord.
 */
function arcPath({ from, to }: Route) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);

  // Same-country pairs are dropped server-side, but a degenerate chord
  // would still produce NaN in the normal below, and NaN in path data
  // silently blanks the whole element.
  if (dist < 0.01) return "";

  const lift = Math.min(dist * 0.26, 6.5);
  const nx = -dy / dist;
  const ny = dx / dist;
  const sign = ny > 0 ? -1 : 1;

  const cx = (from.x + to.x) / 2 + nx * lift * sign;
  const cy = (from.y + to.y) / 2 + ny * lift * sign;

  return `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`;
}
