"use client";

import { motion } from "motion/react";
import type { Biscuit } from "@/lib/washburn";

/**
 * One cup of tea, drawn rather than animated from a file.
 *
 * The steam has to read as a continuous hint of temperature — a shimmer at
 * 40 C, three fast plumes at 100 C — and a fixed Lottie cannot interpolate
 * against live state. Lottie earns its place in the verdict reveal instead,
 * where the animation is discrete and the same every time.
 */

/** 0 at room temperature, 1 at boiling. Everything visual hangs off this. */
export const heatOf = (tempC: number) =>
  Math.max(0, Math.min(1, (tempC - 20) / 80));

/** Rectangular biscuits are rectangular. The rest are round. */
const RECTANGULAR = new Set(["bourbon", "parle-g", "graham-cracker", "biscoff"]);

const CRUMB: Record<string, { body: string; edge: string; top?: string }> = {
  digestive: { body: "#c89a5e", edge: "#a97c45" },
  "chocolate-digestive": { body: "#c89a5e", edge: "#a97c45", top: "#4a2c17" },
  "rich-tea": { body: "#dcbd8a", edge: "#bb9a68" },
  hobnob: { body: "#c08d4e", edge: "#9d6f39" },
  "parle-g": { body: "#e0b86f", edge: "#bd9550" },
  marie: { body: "#e3c491", edge: "#c2a06c" },
  bourbon: { body: "#5a3516", edge: "#3f2410" },
  biscoff: { body: "#b26b35", edge: "#8d5125" },
  oreo: { body: "#2e2a2b", edge: "#1a1718" },
  "graham-cracker": { body: "#c58b4c", edge: "#a26c35" },
};

const crumbOf = (id: string) => CRUMB[id] ?? { body: "#c89a5e", edge: "#a97c45" };

export type CupPhase = "ready" | "dunking" | "locked";

export function Teacup({
  biscuit,
  tempC,
  phase,
  /** 0 before entry, 1 when the biscuit has drunk its whole structural budget. */
  soak,
  className,
}: {
  biscuit: Biscuit | null;
  tempC: number;
  phase: CupPhase;
  soak: number;
  className?: string;
}) {
  const heat = heatOf(tempC);
  const wisps = 1 + Math.round(heat * 2);
  const submerged = phase !== "ready";

  // The tea darkens as the biscuit gives itself up to it.
  const teaTop = submerged ? mix("#9a5a22", "#6d3c14", Math.min(1, soak)) : "#9a5a22";

  const crumb = crumbOf(biscuit?.id ?? "digestive");
  const rect = RECTANGULAR.has(biscuit?.id ?? "");
  const clipId = `soaked-${rect ? "r" : "c"}`;

  return (
    <svg
      viewBox="0 0 320 330"
      className={className}
      role="img"
      aria-label={
        biscuit
          ? `A ${biscuit.name} above a cup of tea at ${Math.round(tempC)} degrees`
          : "A cup of tea"
      }
    >
      <defs>
        <linearGradient id="porcelain" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f3ece0" />
          <stop offset="0.45" stopColor="#fffaf2" />
          <stop offset="1" stopColor="#d9cfbe" />
        </linearGradient>
        <radialGradient id="brew" cx="0.5" cy="0.35" r="0.75">
          <stop offset="0" stopColor={teaTop} />
          <stop offset="1" stopColor="#4a2710" />
        </radialGradient>
        <filter id="soften" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation={1.6 + (1 - heat) * 2.2} />
        </filter>
        {/* Everything below the tea line is wet. */}
        <clipPath id={clipId}>
          <rect x="0" y="0" width="320" height="196" />
        </clipPath>
      </defs>

      {/* ---------------------------------------------------------------- */}
      {/* Steam. Count, opacity and speed all read the temperature.        */}
      {/* ---------------------------------------------------------------- */}
      <g filter="url(#soften)">
        {Array.from({ length: wisps }, (_, i) => {
          const x = 140 + i * 20;
          const delay = i * 0.55;
          const duration = 3.5 - heat * 1.7;
          return (
            <motion.path
              key={i}
              d={`M ${x} 150 C ${x - 14} 120, ${x + 14} 104, ${x} 74 C ${x - 11} 52, ${x + 9} 40, ${x} 22`}
              stroke="#f6efe2"
              strokeWidth={5}
              strokeLinecap="round"
              fill="none"
              initial={false}
              animate={{
                opacity: [0, 0.1 + heat * 0.45, 0],
                y: [12, -26],
                x: [0, i % 2 === 0 ? 7 : -7],
              }}
              transition={{
                duration,
                delay,
                repeat: Infinity,
                ease: "easeOut",
                times: [0, 0.45, 1],
              }}
            />
          );
        })}
      </g>

      {/* ---------------------------------------------------------------- */}
      {/* The biscuit. Descends on hold; the tea line creeps up it.        */}
      {/* ---------------------------------------------------------------- */}
      {biscuit ? (
        <motion.g
          initial={false}
          animate={{
            y: submerged ? 78 : 0,
            rotate: phase === "dunking" ? -8 : 0,
          }}
          transition={{ type: "spring", stiffness: 160, damping: 20 }}
          style={{ originX: "160px", originY: "150px" }}
        >
          {/* The dry biscuit. */}
          {rect ? (
            <rect x="130" y="96" width="60" height="42" rx="4" fill={crumb.body} stroke={crumb.edge} strokeWidth="2" />
          ) : (
            <circle cx="160" cy="117" r="26" fill={crumb.body} stroke={crumb.edge} strokeWidth="2" />
          )}
          {crumb.top ? (
            rect ? (
              <rect x="130" y="96" width="60" height="18" rx="4" fill={crumb.top} opacity="0.95" />
            ) : (
              <path d="M 134 117 A 26 26 0 0 1 186 117 Z" fill={crumb.top} opacity="0.95" />
            )
          ) : null}
          {/* Docker holes, because real biscuits have them. */}
          <g fill={crumb.edge} opacity="0.5">
            <circle cx="150" cy="112" r="1.6" />
            <circle cx="162" cy="106" r="1.6" />
            <circle cx="170" cy="120" r="1.6" />
            <circle cx="154" cy="126" r="1.6" />
          </g>

          {/* The soaked part, revealed only below the tea line. */}
          <g clipPath={`url(#${clipId})`} opacity={submerged ? 1 : 0}>
            {rect ? (
              <rect x="130" y="96" width="60" height="42" rx="4" fill="#6a3f1c" />
            ) : (
              <circle cx="160" cy="117" r="26" fill="#6a3f1c" />
            )}
          </g>
        </motion.g>
      ) : null}

      {/* ---------------------------------------------------------------- */}
      {/* Saucer, cup, handle, tea.                                        */}
      {/* ---------------------------------------------------------------- */}
      <ellipse cx="160" cy="300" rx="104" ry="17" fill="#2c2419" opacity="0.55" />
      <ellipse cx="160" cy="294" rx="100" ry="16" fill="url(#porcelain)" />
      <ellipse cx="160" cy="291" rx="78" ry="11" fill="#d7ccb9" opacity="0.6" />

      {/* Handle behind the cup wall. */}
      <path
        d="M 232 212 C 272 206, 276 262, 230 262"
        stroke="url(#porcelain)"
        strokeWidth="13"
        fill="none"
        strokeLinecap="round"
      />

      <path
        d="M 82 190 L 94 272 Q 96 286 112 286 L 208 286 Q 224 286 226 272 L 238 190 Z"
        fill="url(#porcelain)"
      />
      <ellipse cx="160" cy="190" rx="78" ry="17" fill="#efe6d8" />
      <ellipse cx="160" cy="192" rx="72" ry="14" fill="url(#brew)" />

      {/* Ripples, while something is actually in there. */}
      {phase === "dunking" ? (
        <motion.ellipse
          cx="160"
          cy="192"
          rx="30"
          ry="6"
          fill="none"
          stroke="#e7c9a0"
          strokeWidth="1.4"
          initial={{ opacity: 0.7, scale: 0.4 }}
          animate={{ opacity: 0, scale: 2.2 }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "easeOut" }}
          style={{ originX: "160px", originY: "192px" }}
        />
      ) : null}

      {/* The rim, drawn last so the biscuit passes behind it. */}
      <ellipse
        cx="160"
        cy="190"
        rx="78"
        ry="17"
        fill="none"
        stroke="#fffaf2"
        strokeWidth="4"
      />
    </svg>
  );
}

/** Blend two hex colours. Small enough not to earn a dependency. */
function mix(a: string, b: string, t: number) {
  const parse = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r1, g1, b1] = parse(a);
  const [r2, g2, b2] = parse(b);
  const to = (x: number) => Math.round(x).toString(16).padStart(2, "0");
  return `#${to(r1 + (r2 - r1) * t)}${to(g1 + (g2 - g1) * t)}${to(b1 + (b2 - b1) * t)}`;
}
