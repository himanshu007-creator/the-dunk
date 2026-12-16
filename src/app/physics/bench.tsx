"use client";

import { useId, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { BISCUIT_SHAPES } from "@/lib/biscuit-shapes";
import { MARKS } from "@/components/landing/biscuit-marks";
import { crumbOf } from "@/components/teacup";
import {
  BISCUITS,
  DEPTH_MAX_MM,
  DEPTH_MIN_MM,
  POUR_MAX_C,
  POUR_MIN_C,
  clampDepthMm,
  criticalSoakMm,
  safeDunkSeconds,
  soakedMm,
  wickedMm,
} from "@/lib/washburn";

/**
 * The whole page, as one object you can poke.
 *
 * Everything below this on the page explains a number. This produces one.
 * Drag the biscuit, the tea's heat and how far it goes in; the drawing wicks,
 * the snap line stays where the biscuit's own geometry puts it, and the
 * seconds answer. No new physics: every value comes from the same pure
 * functions in src/lib/washburn.ts that the live Apparatus runs on real
 * dunks, which is the only reason this page is allowed to claim anything.
 *
 * The soak runs on a GSAP tween writing SVG attributes directly rather than
 * through React state. A soak front at 60fps through useState would re-render
 * the whole instrument sixty times a second to move one line.
 */

/** How much biscuit the drawing shows, in mm, and how big a mm is.
    50 mm, because criticalSoakMm reaches 41.2 across the ten biscuits and a
    snap line drawn off the top of the figure is worse than no snap line. */
const SHOWN_MM = 50;
const PX = 4;
const TOP = 24;
const BOTTOM = TOP + SHOWN_MM * PX;
const MID = 150;

export function Bench() {
  const uid = useId();
  const preview = useRef<SVGGElement>(null);
  const firstBiscuit = useRef(true);

  const ids = {
    crumb: `${uid}-crumb`,
    wet: `${uid}-wet`,
    clip: `${uid}-clip`,
  };

  const [idx, setIdx] = useState(0);
  const [tempC, setTempC] = useState(80);
  const [depthMm, setDepthMm] = useState(12);

  const biscuit = BISCUITS[idx]!;
  const depth = clampDepthMm(depthMm);
  const critical = criticalSoakMm(biscuit);
  const safe = safeDunkSeconds(biscuit, tempC, depth);
  const firstSecond = wickedMm(biscuit, tempC, 1);

  const halfW = (biscuit.thicknessMm * PX) / 2;
  const y = (mm: number) => BOTTOM - Math.min(SHOWN_MM, mm) * PX;

  const root = useRef<SVGSVGElement>(null);

  // Flash the chosen biscuit, hold it a second, then get out of the way.
  //
  // Keyed on idx alone. The tea and depth sliders change the drawing too,
  // and covering it every time somebody drags a slider would hide the one
  // thing they are dragging it to watch.
  useGSAP(
    () => {
      const el = preview.current;
      if (!el) return;
      if (firstBiscuit.current) {
        firstBiscuit.current = false;
        return;
      }
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        // No flash at all rather than a snap: a full-bleed panel appearing
        // and vanishing with no transition is precisely what the setting is
        // there to prevent.
        return;
      }
      gsap
        .timeline()
        .set(el, { opacity: 0 })
        .to(el, { opacity: 1, duration: 0.18, ease: "power2.out" })
        .to(el, { opacity: 0, duration: 0.5, ease: "power2.in" }, "+=1");
    },
    { dependencies: [idx], scope: root }
  );
  const front = useRef<SVGRectElement>(null);
  const clock = useRef<SVGTextElement>(null);

  useGSAP(
    () => {
      const wet = front.current;
      const text = clock.current;
      if (!wet || !text) return;

      const draw = (seconds: number) => {
        const mm = soakedMm(biscuit, tempC, Math.max(seconds, 0.001), depth);
        const top = y(mm);
        wet.setAttribute("y", String(top));
        wet.setAttribute("height", String(Math.max(0, BOTTOM - top)));
        text.textContent = `${seconds.toFixed(1)} s`;
      };

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        // The end of the story, held still: the moment it gives way.
        draw(safe);
        return;
      }

      // Real seconds would make a five-second biscuit a five-second wait.
      // The clock still reads true; only the playback is compressed.
      const proxy = { t: 0 };
      const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.1 });
      tl.to(proxy, {
        t: safe,
        duration: Math.min(2.6, Math.max(1, safe * 0.45)),
        ease: "none",
        onUpdate: () => draw(proxy.t),
      });
      // The failure, then a beat to notice it.
      tl.to(root.current, { x: 2, duration: 0.05, repeat: 5, yoyo: true }, ">");
      tl.set({}, {}, "+=0.5");
      return () => void tl.kill();
    },
    { dependencies: [idx, tempC, depth, safe, biscuit], scope: root, revertOnUpdate: true }
  );

  return (
    <figure className="border border-line bg-panel p-4 sm:p-6">
      <div className="grid gap-6 sm:grid-cols-[auto_1fr] sm:gap-8">
        {/* --- the drawing ------------------------------------------- */}
        <svg
          ref={root}
          viewBox="0 0 300 290"
          className="mx-auto h-[260px] w-full max-w-[300px]"
          role="img"
          aria-label={`A ${biscuit.name} lowered ${depth.toFixed(0)} millimetres into tea at ${tempC.toFixed(0)} degrees. The tea soaks ${critical.toFixed(1)} millimetres into it before it snaps, which takes ${safe.toFixed(1)} seconds.`}
        >
          <defs>
            {/* userSpaceOnUse, or the stipple rescales with the biscuit and
                appears to breathe every time the thickness changes. */}
            <pattern
              id={ids.crumb}
              patternUnits="userSpaceOnUse"
              width="7"
              height="7"
            >
              <circle cx="1.5" cy="1.5" r="0.8" fill="var(--art-crumb-dark)" opacity="0.5" />
              <circle cx="5" cy="4.5" r="0.65" fill="var(--art-crumb-dark)" opacity="0.4" />
            </pattern>
            <clipPath id={ids.clip}>
              <rect
                x={MID - halfW}
                y={TOP}
                width={halfW * 2}
                height={BOTTOM - TOP}
                rx="2"
              />
            </clipPath>
          </defs>

          {/* The tea. Drawn first, so the biscuit sits in it. */}
          <rect
            x="40"
            y={y(depth)}
            width="220"
            height={BOTTOM + 26 - y(depth)}
            fill="var(--art-tea)"
            opacity="0.22"
          />
          <line
            x1="40"
            x2="260"
            y1={y(depth)}
            y2={y(depth)}
            stroke="var(--art-tea)"
            strokeWidth="1.5"
          />
          <text x="44" y={y(depth) - 6} className="fill-tea" fontSize="10">
            tea · {depth.toFixed(0)} mm in
          </text>

          {/* The biscuit, in section. */}
          <g clipPath={`url(#${ids.clip})`}>
            <rect
              x={MID - halfW}
              y={TOP}
              width={halfW * 2}
              height={BOTTOM - TOP}
              fill="var(--art-crumb)"
            />
            <rect
              x={MID - halfW}
              y={TOP}
              width={halfW * 2}
              height={BOTTOM - TOP}
              fill={`url(#${ids.crumb})`}
            />
            {/* The soaked part, which only ever grows. */}
            <rect
              ref={front}
              x={MID - halfW}
              y={BOTTOM}
              width={halfW * 2}
              height="0"
              fill="var(--art-tea)"
              opacity="0.72"
            />
          </g>
          <rect
            x={MID - halfW}
            y={TOP}
            width={halfW * 2}
            height={BOTTOM - TOP}
            rx="2"
            fill="none"
            stroke="var(--art-ink)"
            strokeWidth="1.5"
          />

          {/* The line it must not cross. A property of the biscuit alone. */}
          <line
            x1={MID - halfW - 26}
            x2={MID + halfW + 26}
            y1={y(critical)}
            y2={y(critical)}
            stroke="var(--color-lost)"
            strokeWidth="1.5"
            strokeDasharray="5 3"
          />
          <text
            x={MID + halfW + 30}
            y={y(critical) + 3.5}
            className="fill-lost"
            fontSize="10"
          >
            snaps
          </text>

          <text
            x={MID - halfW - 30}
            y={y(critical) + 3.5}
            textAnchor="end"
            className="fill-muted"
            fontSize="10"
          >
            {critical.toFixed(1)} mm
          </text>

          {/* The clock, counting the soak it is drawing. */}
          <text
            ref={clock}
            x={MID}
            y={BOTTOM + 44}
            textAnchor="middle"
            className="fill-tea font-mono"
            fontSize="22"
          >
            0.0 s
          </text>
          {/* The biscuit you just chose, face on, for a moment.
              The drawing underneath is a slice through the thing, which is
              the only view that can show tea climbing. It is also a view
              nobody has ever seen a biscuit in, so picking "Hobnob" off a
              list of ten words and being shown a brown rectangle tells you
              nothing about whether you picked the right one. This answers
              that, then gets out of the way. */}
          <g ref={preview} opacity="0" aria-hidden="true" style={{ pointerEvents: "none" }}>
            <rect x="0" y="0" width="300" height="290" fill="var(--color-panel)" />
            <g transform="translate(78 44) scale(0.72)">
              <path
                d={BISCUIT_SHAPES[biscuit.id]}
                fill={crumbOf(biscuit.id).top ?? crumbOf(biscuit.id).body}
                stroke="var(--art-ink)"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              {MARKS[biscuit.id]}
            </g>
            <text
              x="150"
              y="238"
              textAnchor="middle"
              className="fill-ink"
              style={{ fontSize: 15, fontFamily: "var(--font-display)" }}
            >
              {biscuit.name}
            </text>
          </g>
        </svg>

        {/* --- the three things you drag ------------------------------ */}
        <div>
          <p className="label">The biscuit</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {BISCUITS.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setIdx(i)}
                aria-pressed={i === idx}
                className={`min-h-9 border px-2.5 py-1 text-xs transition-colors ${
                  i === idx
                    ? "border-tea bg-tea/15 text-tea"
                    : "border-line text-muted hover:border-edge hover:text-ink"
                }`}
              >
                {b.name}
              </button>
            ))}
          </div>

          <Slider
            id={`${uid}-temp`}
            label="The tea"
            value={tempC}
            min={POUR_MIN_C}
            max={POUR_MAX_C}
            step={1}
            onChange={setTempC}
            read={`${tempC.toFixed(0)} °C`}
          />
          <Slider
            id={`${uid}-depth`}
            label="How far in"
            value={depth}
            min={DEPTH_MIN_MM}
            max={DEPTH_MAX_MM}
            step={0.5}
            onChange={setDepthMm}
            read={`${depth.toFixed(1)} mm`}
          />

          <div className="mt-5 border-t border-line pt-4">
            <p className="label">You have</p>
            <p className="display tnum text-sub text-tea-bright">
              {safe.toFixed(1)} seconds
            </p>
            <p className="mt-1 text-small text-muted">
              before {biscuit.name} gives way. The tea climbs{" "}
              <span className="tnum text-steam">
                {firstSecond.toFixed(1)} mm
              </span>{" "}
              in the first second alone, and it snaps once{" "}
              <span className="tnum text-steam">{critical.toFixed(1)} mm</span>{" "}
              has gone soft.
            </p>
          </div>
        </div>
      </div>

      <figcaption className="fig mt-4">
        Fig. 1. Drag any of the three. Hotter tea is thinner tea, and thinner
        tea climbs faster.
      </figcaption>
    </figure>
  );
}

function Slider({
  id,
  label,
  value,
  min,
  max,
  step,
  onChange,
  read,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (n: number) => void;
  read: string;
}) {
  return (
    <div className="mt-4">
      <div className="flex items-baseline justify-between">
        <label className="label" htmlFor={id}>
          {label}
        </label>
        <span className="tnum text-sm text-tea">{read}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2"
      />
    </div>
  );
}
