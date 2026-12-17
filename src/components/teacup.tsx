"use client";

import { useCallback, useId, useRef } from "react";
import { MOTION, gsap, useGSAP } from "@/lib/gsap";
import { DEPTH_MAX_MM, DEPTH_MIN_MM, clampDepthMm, type Biscuit } from "@/lib/washburn";

/**
 * One glass of tea, a biscuit, and the hand that is about to ruin it.
 *
 * Drawn rather than played from a file: the steam has to read as a continuous
 * hint of temperature and the arm has to stop wherever the dunker taps, and no
 * pre-rendered animation can interpolate against live state. Lottie earns its
 * place in the verdict reveal instead, where the animation is discrete.
 *
 * The cup is glass on purpose. Depth is the whole mechanic, and behind
 * porcelain the dunker cannot see any of it — the biscuit would simply vanish
 * at the rim and reappear with a verdict. Glass chai tumblers are also the
 * commonest dunking vessel on earth, so this costs nothing in honesty.
 */

export const VIEWBOX = { w: 320, h: 340 };

/* ------------------------------------------------------------------ */
/* Arm geometry                                                        */
/*                                                                     */
/* The forearm pivots at the elbow, so the biscuit travels an arc and   */
/* its height is a function of one rotation angle. The elbow sits well  */
/* off the right edge of the frame, which matters: a short forearm      */
/* pivoting from the corner sweeps the biscuit sideways out of the cup  */
/* entirely, where a long one entering from the side keeps the arc      */
/* near-vertical over the tea. At full depth the biscuit drifts 36px    */
/* right, which is still comfortably inside the glass.                  */
/* ------------------------------------------------------------------ */

export const ELBOW = { x: 760, y: 70 };
/** Distance from elbow to the biscuit's centre. Fixed: it is one forearm. */
const ARM_R = 600.75;
/** Bearing of elbow→biscuit at zero rotation, in degrees. */
const ARM_A0 = 177.14;
/** The surface of the tea, in user units. */
export const TEA_Y = 158;
/** The inside of the glass bottom. Depth cannot exceed this. */
const TEA_FLOOR = 268;
const BISCUIT_R = 26;
/** How many user units one millimetre of immersion is worth. */
const PX_PER_MM = 3;

/** Where the guide line sits for a given depth. Exported so the swing can
 *  move the line itself, frame by frame, without a React render. */
export const guideYFor = (mm: number) => TEA_Y + clampDepthMm(mm) * PX_PER_MM;

/** The depth whose guide line sits at this height: the inverse of guideYFor.
 *  The drag needs to turn a finger into a depth, and the geometry that owns
 *  PX_PER_MM should be the thing that answers. */
export const mmAtGuideY = (y: number) => clampDepthMm((y - TEA_Y) / PX_PER_MM);

/**
 * Where the aiming swing starts and ends.
 *
 * Both are clear of the tea: while aiming, the biscuit hovers. The swing's
 * position maps linearly onto the depth it is *promising*, which is a
 * different thing from where the arm ends up once the hand commits.
 */
export const SWING = { top: 1.334, bottom: -3.061 };

/**
 * Where the hand sits in its own coordinates before the forearm swings it.
 *
 * The hand and biscuit live in a group that counter-rotates by -θ, so they
 * stay level while the forearm rotates — which is what a wrist does. The
 * counter-rotation has to turn about this point, the biscuit's centre at
 * zero rotation, or the hand slides off the biscuit as the arm moves.
 */
export const WRIST_PIVOT = { x: 160, y: 100 };


const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Biscuit centre height for a given arm rotation. */
const centreYAt = (rotation: number) =>
  ELBOW.y + ARM_R * Math.sin(rad(ARM_A0 + rotation));

/** The arm rotation that puts the biscuit's centre at this height. */
function rotationForCentreY(y: number): number {
  const s = Math.max(-1, Math.min(1, (y - ELBOW.y) / ARM_R));
  // The hand is to the LEFT of the elbow, so cos is negative: take the
  // second-quadrant branch of asin, not the principal one.
  return 180 - deg(Math.asin(s)) - ARM_A0;
}

/**
 * The depth the dunker is currently promising, from where the swing is.
 *
 * Linear across the swing rather than trigonometric, because the swing
 * happens above the tea where there is no immersion to measure. High in the
 * arc means a timid dunk, low means a committed one.
 */
export function depthAtRotation(rotation: number): number {
  const t = (rotation - SWING.top) / (SWING.bottom - SWING.top);
  return clampDepthMm(DEPTH_MIN_MM + t * (DEPTH_MAX_MM - DEPTH_MIN_MM));
}

/** The arm rotation that immerses the biscuit exactly this deep. */
export function rotationForDepth(mm: number): number {
  return rotationForCentreY(TEA_Y + clampDepthMm(mm) * PX_PER_MM - BISCUIT_R);
}

/** The arm rotation that holds the biscuit clear of the tea. */
export const LIFTED_ROTATION = SWING.top;

/** 0 at room temperature, 1 at boiling. Everything visual hangs off this. */
export const heatOf = (tempC: number) => Math.max(0, Math.min(1, (tempC - 20) / 80));

/** Rectangular biscuits are rectangular. The rest are round. */
const RECTANGULAR = new Set(["bourbon", "parle-g", "graham-cracker", "biscoff"]);

export const CRUMB: Record<string, { body: string; edge: string; top?: string }> = {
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

export const crumbOf = (id: string) => CRUMB[id] ?? { body: "#c89a5e", edge: "#a97c45" };

/**
 * A literal stack, not `var(--font-mono)`.
 *
 * A CSS custom property in an SVG presentation attribute resolves only while
 * the node is in a document that declares it — which is true on the page and
 * false the moment `certificate.ts` serialises this SVG to rasterise it. One
 * concrete stack renders identically in both places.
 */
const MONO = "'IBM Plex Mono', ui-monospace, Menlo, monospace";

/* The hand. Creases are a darker *saturated* skin tone, never grey or black,
   which is the difference between a crease and a scratch. */
const SKIN = "#e8cdae";
const SKIN_SHADE = "#cfb28f";
const SKIN_LIT = "#f6e8d2";
const CREASE = "#a8784c";
const NAIL = "#f4e3cc";
const SKIN_EDGE = "#c29a6f";

/** The default glass, and the palette offered to the dunker. */
export const DEFAULT_CUP = "#f3ece0";

/** Lighten or darken a hex colour, so one swatch yields a whole cup. */
export function shade(hex: string, amount: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  const mix = (c: number) =>
    Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount));
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/* The glass, as one shape, reused for the fill, the tint and the clip. */
const GLASS = "M 74 150 L 102 266 Q 105 280 120 280 L 200 280 Q 215 280 218 266 L 246 150 Z";
/* Its interior, inset by the wall thickness. */
const GLASS_INNER = "M 82 155 L 108 262 Q 110 273 122 273 L 198 273 Q 210 273 212 262 L 238 155 Z";

export type CupPhase = "ready" | "dunking" | "locked";

export function Teacup({
  biscuit,
  tempC,
  phase,
  /** 0 before entry, 1 when the biscuit has drunk its whole structural budget. */
  soak,
  /** Show the forearm and the biscuit it is holding. */
  showArm = false,
  /** Depth guide line, drawn while the dunker is still aiming. */
  guideMm,
  /** Seconds under, rendered above the rim once the biscuit is in. */
  timerSeconds,
  /** The cup the dunker made. */
  cupColor = DEFAULT_CUP,
  cupText,
  /** The biscuit has structurally failed and is in two pieces. */
  broken = false,
  className,
  svgRef,
}: {
  biscuit: Biscuit | null;
  tempC: number;
  phase: CupPhase;
  soak: number;
  showArm?: boolean;
  guideMm?: number | null;
  timerSeconds?: number | null;
  cupColor?: string;
  cupText?: string;
  broken?: boolean;
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
}) {
  const root = useRef<SVGSVGElement>(null);

  /**
   * Both refs, not one.
   *
   * This was `ref={svgRef ?? root}`, so whenever a parent passed svgRef --
   * which the reveal does, to serialise the cup into the certificate -- this
   * component's own root never attached. Every useGSAP here is scoped to
   * root, so on the one page where the soak matters most the steam, the wet
   * line, the darkening tea and the phase transitions were all silently
   * doing nothing, and GSAP was saying so in the console.
   */
  const attach = useCallback(
    (node: SVGSVGElement | null) => {
      root.current = node;
      if (typeof svgRef === "function") svgRef(node);
      else if (svgRef) (svgRef as React.RefObject<SVGSVGElement | null>).current = node;
    },
    [svgRef]
  );

  const heat = heatOf(tempC);

  const crumb = crumbOf(biscuit?.id ?? "digestive");
  // SVG ids are document-global: two cups on one page would silently share
  // the first one's gradients, so every id this component defines is scoped.
  const uid = useId().replace(/:/g, "");
  const ids = {
    glass: `glass-${uid}`,
    brew: `brew-${uid}`,
    soften: `soften-${uid}`,
    clip: `inside-${uid}`,
    wet: `wet-${uid}`,
    damp: `damp-${uid}`,
    soaked: `soaked-${uid}`,
    dampEdge: `damp-edge-${uid}`,
  };

  const rect = RECTANGULAR.has(biscuit?.id ?? "");

  // --- steam, continuous, retargeted whenever the kettle moves ------------
  // This is the only thing that tells the dunker how hot the tea is, so it
  // has to carry real information: how many wisps, how bright, how fast.
  useGSAP(
    () => {
      const wisps = gsap.utils.toArray<SVGPathElement>("[data-wisp]");
      wisps.forEach((wisp, i) => {
        gsap.killTweensOf(wisp);
        const visible = i <= Math.round(heat * 4);
        gsap.set(wisp, { transformOrigin: "50% 100%" });
        gsap.fromTo(
          wisp,
          { y: 16, opacity: 0, scaleX: 0.65 },
          {
            y: -34,
            scaleX: 1.2,
            duration: 4.2 - heat * 2.6,
            delay: i * 0.42,
            repeat: -1,
            ease: "none",
            keyframes: {
              opacity: [0, visible ? 0.1 + heat * 0.62 : 0, 0],
              easeEach: "none",
            },
          }
        );
      });
    },
    { dependencies: [heat], scope: root }
  );

  // --- the wet line climbs the crumb --------------------------------------
  //
  // Driven by the live soak fraction, not by a timer, so what you see is the
  // Washburn number. Two rules the physics insists on: it never goes back
  // down, and the damp halo always leads the hard line.
  const highWater = useRef(0);
  useGSAP(
    () => {
      // Read inside the effect, which only ever runs on the client.
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const travel = BIS_BOT - BIS_TOP;
      highWater.current = Math.max(highWater.current, Math.min(1.08, soak));
      const risen = highWater.current * travel;
      const targets = root.current?.querySelectorAll("[data-wet-level], [data-damp-level]");
      if (!targets?.length) return;
      gsap.to(targets, {
        // The damp edge runs 7 units ahead of the soaked edge.
        y: (i: number) => -(risen + i * 7),
        duration: reduced ? 0 : 0.35,
        ease: "none",
        overwrite: true,
      });
    },
    { dependencies: [soak, rect], scope: root }
  );

  // --- the tea darkens as the biscuit gives itself up to it ---------------
  useGSAP(
    () => {
      // Query the node rather than hand GSAP a selector string: this is the
      // only effect here that used one, and it was the only one warning
      // "target not found" on pages where the cup mounts after the tween.
      const stop = root.current?.querySelector("[data-brew-stop]");
      if (!stop) return;
      gsap.to(stop, {
        attr: { "stop-color": gsap.utils.interpolate("#a1601f", "#542d0d", Math.min(1, soak)) },
        duration: 0.3,
        ease: "none",
      });
    },
    { dependencies: [soak], scope: root }
  );

  // --- ripples, only while something is actually in there -----------------
  useGSAP(
    () => {
      const ring = root.current?.querySelector("[data-ripple]");
      if (!ring) return;
      if (phase !== "dunking") {
        gsap.killTweensOf(ring);
        gsap.set(ring, { opacity: 0 });
        return;
      }
      // svgOrigin, not transformOrigin: a pixel transform-origin on an SVG
      // child is resolved against the element's own box, which sends the ring
      // flying off to the corner instead of spreading from the tea surface.
      gsap.fromTo(
        ring,
        { opacity: 0.7, scale: 0.4, svgOrigin: `160 ${TEA_Y}` },
        { opacity: 0, scale: 2.1, duration: 1.2, repeat: -1, ease: MOTION.arrive, svgOrigin: `160 ${TEA_Y}` }
      );
    },
    { dependencies: [phase], scope: root }
  );

  const glassLight = shade(cupColor, 0.4);
  const glassDark = shade(cupColor, -0.25);
  const guideY =
    guideMm != null ? TEA_Y + clampDepthMm(guideMm) * PX_PER_MM : null;

  /** The biscuit's own outline, so the wet layers cannot drift from it. */
  const shapeEl = (fill: string) =>
    rect ? (
      <rect x="130" y="79" width="60" height="42" rx="4" fill={fill} />
    ) : (
      <circle cx="160" cy="100" r={BISCUIT_R} fill={fill} />
    );

  /** Top and bottom of the crumb, which is how far the wet line can travel. */
  const BIS_TOP = rect ? 79 : 74;
  const BIS_BOT = rect ? 121 : 126;

  const Biscuit = () => (
    <>
      {broken ? (
        // Two halves, parted along the wet line and tipping apart.
        <>
          <g transform="rotate(-18 146 107)">
            <path
              d={rect ? "M 130 79 L 158 79 L 158 121 L 130 121 Z" : "M 160 74 A 26 26 0 0 0 160 126 Z"}
              fill={crumb.body}
              stroke={crumb.edge}
              strokeWidth="2"
            />
          </g>
          <g transform="rotate(22 176 111)">
            <path
              d={rect ? "M 162 79 L 190 79 L 190 121 L 162 121 Z" : "M 160 74 A 26 26 0 0 1 160 126 Z"}
              fill={crumb.body}
              stroke={crumb.edge}
              strokeWidth="2"
            />
          </g>
        </>
      ) : (
        <>
          {rect ? (
            <rect x="130" y="79" width="60" height="42" rx="4" fill={crumb.body} stroke={crumb.edge} strokeWidth="2" />
          ) : (
            <circle cx="160" cy="100" r={BISCUIT_R} fill={crumb.body} stroke={crumb.edge} strokeWidth="2" />
          )}
          {crumb.top ? (
            rect ? (
              <rect x="130" y="79" width="60" height="18" rx="4" fill={crumb.top} opacity="0.95" />
            ) : (
              <path d="M 134 100 A 26 26 0 0 1 186 100 Z" fill={crumb.top} opacity="0.95" />
            )
          ) : null}
          <g fill={crumb.edge} opacity="0.5">
            <circle cx="150" cy="95" r="1.6" />
            <circle cx="162" cy="89" r="1.6" />
            <circle cx="170" cy="103" r="1.6" />
            <circle cx="154" cy="109" r="1.6" />
          </g>

          {/* Damp halo, then the soaked crumb, then uneven saturation. The
              line only ever rises: a biscuit does not un-soak. */}
          <g mask={`url(#${ids.damp})`} opacity="0.25">
            {shapeEl(shade(crumb.body, -0.3))}
          </g>
          <g mask={`url(#${ids.wet})`}>
            {shapeEl(`url(#${ids.soaked})`)}
            <g fill="#2f1806" opacity="0.28">
              <ellipse cx="150" cy="112" rx="11" ry="6" />
              <ellipse cx="172" cy="118" rx="8" ry="4.5" />
            </g>
          </g>
        </>
      )}
    </>
  );

  const hotness =
    heat > 0.82 ? "furiously steaming" : heat > 0.55 ? "steaming" : heat > 0.3 ? "barely steaming" : "still";

  return (
    <svg
      ref={attach}
      viewBox={`0 0 ${VIEWBOX.w} ${VIEWBOX.h}`}
      className={className}
      role="img"
      aria-label={
        biscuit
          ? `A ${biscuit.name} ${broken ? "broken in two" : "held"} above a ${hotness} glass of tea`
          : `A ${hotness} glass of tea`
      }
    >
      <defs>
        <linearGradient id={ids.glass} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={glassDark} stopOpacity="0.72" />
          <stop offset="0.3" stopColor={glassLight} stopOpacity="0.34" />
          <stop offset="0.72" stopColor={cupColor} stopOpacity="0.3" />
          <stop offset="1" stopColor={glassDark} stopOpacity="0.78" />
        </linearGradient>
        <linearGradient id={ids.brew} x1="0" y1="0" x2="0" y2="1">
          <stop data-brew-stop offset="0" stopColor="#a1601f" />
          <stop offset="1" stopColor="#3a2009" />
        </linearGradient>
        <filter id={ids.soften} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation={1.5 + (1 - heat) * 2.4} />
        </filter>
        {/* Nothing the biscuit does may escape the inside of the glass. */}
        <clipPath id={ids.clip}>
          <path d={GLASS_INNER} />
        </clipPath>

        {/* ---- the wet line ------------------------------------------- *
         * Tea climbing the crumb, driven by the live Washburn number.
         *
         * Three layers rather than two gradient stops, because the boundary
         * has to be irregular (wicking is uneven, and a dead-straight
         * waterline is the tell), because there are genuinely three zones —
         * soaked, damp, dry — and because moving a <g> is a transform while
         * animating a <stop offset> rewrites the paint server every frame.
         *
         * maskUnits="userSpaceOnUse" with an explicit generous box: the
         * default mask region is the bbox plus 10%, and the level travels
         * well outside that.                                              */}
        <mask id={ids.wet} maskUnits="userSpaceOnUse" x="100" y="20" width="120" height="200">
          <g data-wet-level>
            <path
              d="M 100 126 C 112 123.4 124 128.4 136 125.2 C 148 122.2 162 127.6 174 124.6 C 186 122 196 126.4 220 124.8 L 220 220 L 100 220 Z"
              fill="#fff"
            />
          </g>
        </mask>

        {/* The damp halo runs a few units ahead of the hard line. */}
        {/* Parked so that at rest, with the 7-unit lead applied, the opaque
            edge sits just BELOW the crumb: a dry biscuit shows nothing. */}
        <linearGradient id={ids.dampEdge} gradientUnits="userSpaceOnUse" x1="0" y1="119" x2="0" y2="135">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="1" />
        </linearGradient>
        <mask id={ids.damp} maskUnits="userSpaceOnUse" x="100" y="20" width="120" height="200">
          <g data-damp-level>
            <rect x="100" y="20" width="120" height="200" fill={`url(#${ids.dampEdge})`} />
          </g>
        </mask>

        {/* Darkest at the bottom: that edge has been under longest. */}
        <linearGradient id={ids.soaked} gradientUnits="userSpaceOnUse" x1="0" y1="74" x2="0" y2="126">
          <stop offset="0" stopColor={shade(crumb.body, -0.42)} />
          <stop offset="1" stopColor={shade(crumb.body, -0.68)} />
        </linearGradient>
      </defs>

      {/* Steam, behind the glass. Five wisps; how many you see is the reading. */}
      <g filter={`url(#${ids.soften})`}>
        {[0, 1, 2, 3, 4].map((i) => {
          const x = 128 + i * 16;
          return (
            <path
              key={i}
              data-wisp
              d={`M ${x} 140 C ${x - 13} 112, ${x + 13} 96, ${x} 68 C ${x - 10} 48, ${x + 9} 36, ${x} 18`}
              stroke="var(--art-steam)"
              strokeWidth={5}
              strokeLinecap="round"
              fill="none"
              opacity={0}
            />
          );
        })}
      </g>

      {/* Saucer. */}
      <ellipse cx="160" cy="296" rx="100" ry="15" fill="var(--art-shadow)" opacity="var(--art-shadow-alpha)" />
      <ellipse cx="160" cy="291" rx="96" ry="14" fill={cupColor} opacity="0.92" />
      <ellipse cx="160" cy="288" rx="74" ry="10" fill={glassLight} opacity="0.85" />

      {/* Handle, behind the body. */}
      <path
        d="M 240 178 C 284 172, 288 236, 236 236"
        stroke={cupColor}
        strokeOpacity="0.8"
        strokeWidth="12"
        fill="none"
        strokeLinecap="round"
      />

      {/* The tea itself, a visible column, so depth means something. */}
      <g clipPath={`url(#${ids.clip})`}>
        <rect x="70" y={TEA_Y} width="180" height={TEA_FLOOR - TEA_Y + 20} fill={`url(#${ids.brew})`} />

        {/* Where the biscuit ends up if you stop the hand right now.
            The swing moves these two nodes directly, sixty times a second,
            rather than re-rendering the whole cup for a number. */}
        {guideY != null ? (
          <>
            {/* Porcelain, not tea. The guide is drawn ON the tea, and the
                tea colour against the brew is brown on brown: the line was
                there and you could not see it, which stopped mattering the
                moment it became the thing you aim by. --art-paper is the
                one token guaranteed to oppose the brew in both themes. */}
            <line
              data-guide-line
              x1="78"
              y1={guideY}
              x2="242"
              y2={guideY}
              stroke="var(--art-paper)"
              strokeWidth="1.8"
              strokeDasharray="6 5"
              opacity="0.95"
            />
            {/* Below the line, not above: at a shallow depth the line sits
                right under the surface, and anything above it disappears
                behind the tea-surface ellipse. Left-anchored and well inside,
                because the glass tapers and a right-hung label gets clipped. */}
            <text
              data-guide-label
              x="106"
              y={guideY + 15}
              textAnchor="start"
              fill="var(--art-paper)"
              fontSize="13"
              fontFamily={MONO}
              opacity="0.95"
            >
              {clampDepthMm(guideMm ?? 0).toFixed(0)} mm
            </text>
          </>
        ) : null}
      </g>

      {/* The arm, the hand, the biscuit. One group, pivoting at the elbow.
          Drawn after the tea so the biscuit is visible descending into it,
          and before the glass tint so the submerged part looks submerged. */}
      {showArm && biscuit ? (
        <g data-arm style={{ transformOrigin: `${ELBOW.x}px ${ELBOW.y}px` }}>
          {/* Forearm: off-frame elbow to the wrist, and near-horizontal on
              purpose. Rotation moves the hand perpendicular to the forearm,
              so a horizontal forearm is what makes the biscuit travel
              straight DOWN. It tapers toward the wrist; an even-width slab is
              what reads as a plank. It stays in the arm group because the
              forearm is the thing that actually rotates. */}
          <g opacity="0.78">
            <path d="M 764 8 L 246 62 L 242 26 L 760 -28 Z" fill={SKIN} />
            <path
              d="M 752 -10 L 245 42"
              stroke={SKIN_LIT}
              strokeWidth="2.5"
              strokeOpacity="0.32"
              strokeLinecap="round"
            />
          </g>

          {/* The hand, counter-rotated so it hangs level however the forearm
              is angled — which is what a wrist does, and what stops the
              biscuit entering the tea tilted.

              Reaching across a table, the hand continues forward from a level
              forearm and the fingers curl DOWN at the far end to pinch. That
              is the posture drawn here. Proportions follow the drawing
              literature: palm wider than both wrist and fingers, thumb with
              two phalanges coming from in FRONT of the palm plane, its tip
              meeting the index's first joint, and the other three fingers as
              one curled mass. Four articulated digits is what makes an SVG
              hand read as a glove. */}
          <g
            data-wrist
            opacity="0.85"
            style={{ transformOrigin: `${WRIST_PIVOT.x}px ${WRIST_PIVOT.y}px` }}
          >
            {/* Three fingers curled under, one darker mass. */}
            <path
              d="M 243 62 Q 229 69 225 81 Q 223 90 233 91 Q 244 90 248 78 Z"
              fill={SKIN_SHADE}
              stroke={SKIN_EDGE}
              strokeWidth="0.8"
              strokeOpacity="0.5"
            />

            {/* Back of the hand and palm: widest part of the drawing. */}
            <path
              d="M 246 24 Q 257 44 247 65 Q 233 81 211 77 Q 191 72 193 55 Q 197 37 217 27 Z"
              fill={SKIN}
              stroke={SKIN_EDGE}
              strokeWidth="0.9"
              strokeOpacity="0.55"
            />

            {/* The thenar wedge between thumb and index: convex, squeezed by
                the pinch. Never a V. One curve, and it is the single cue that
                most makes this read as a hand rather than a paddle. */}
            <path
              d="M 207 69 Q 197 77 195 90 Q 203 93 210 84 Q 214 76 212 68 Z"
              fill={SKIN}
            />

            {/* Index, reaching out and curling down onto the biscuit's top
                edge, BEHIND it. Tapered, with a visible gap from the palm. */}
            <path
              d="M 203 49 Q 186 55 173 66 Q 161 76 156 85 Q 153 92 160 94 Q 167 95 173 87 Q 183 75 195 67 Q 205 60 207 54 Z"
              fill={SKIN}
              stroke={SKIN_EDGE}
              strokeWidth="0.9"
              strokeOpacity="0.55"
            />
            <path
              d="M 186 64 Q 176 73 168 84"
              fill="none"
              stroke={CREASE}
              strokeWidth="1.1"
              strokeLinecap="round"
              strokeOpacity="0.34"
            />

            {/* Distal palmar crease. */}
            <path
              d="M 213 59 Q 225 63 237 57"
              fill="none"
              stroke={CREASE}
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeOpacity="0.24"
            />
          </g>

          <Biscuit />

          {/* The thumb goes IN FRONT of the biscuit. That overlap is the whole
              difference between held and hovering beside it, which is why it
              is drawn after the biscuit and counter-rotated on the same
              pivot. */}
          <g
            data-wrist
            opacity="0.85"
            style={{ transformOrigin: `${WRIST_PIVOT.x}px ${WRIST_PIVOT.y}px` }}
          >
            <path
              d="M 215 81 Q 203 85 190 91 Q 179 96 173 92 Q 168 87 174 82 Q 185 75 199 72 Z"
              fill={SKIN}
              stroke={SKIN_EDGE}
              strokeWidth="0.9"
              strokeOpacity="0.55"
            />
            {/* One fingernail. Highest detail-per-pixel in the drawing. */}
            <path d="M 173 85 Q 178 81 182 85 Q 181 90 176 90 Z" fill={NAIL} fillOpacity="0.7" />
            {/* Thumb MCP crease. */}
            <path
              d="M 206 83 Q 212 79 216 74"
              fill="none"
              stroke={CREASE}
              strokeWidth="1.1"
              strokeLinecap="round"
              strokeOpacity="0.26"
            />
          </g>
        </g>
      ) : null}

      {/* A free-standing biscuit, for the pages that show no arm. */}
      {!showArm && biscuit ? <Biscuit /> : null}

      {/* The glass in front: a tint, not a wall. */}
      <path d={GLASS} fill={`url(#${ids.glass})`} />
      {/* Contour. Seven of the eight cup swatches are pale and were chosen
          to glow against near-black; on paper they need an outline or they
          vanish, and an outline is what an engraving is made of anyway. */}
      <path d={GLASS} fill="none" stroke="var(--art-ink)" strokeWidth="2" strokeLinejoin="round" />
      <path
        d="M 92 162 L 112 258"
        stroke="#ffffff"
        strokeOpacity="0.75"
        strokeWidth="5"
        strokeLinecap="round"
      />

      {/* Whatever the dunker had printed on their cup. */}
      {cupText ? (
        <text
          x="160"
          y="238"
          textAnchor="middle"
          fill={shade(cupColor, -0.7)}
          fontSize="18"
          fontFamily={MONO}
          letterSpacing="0.5"
        >
          {cupText}
        </text>
      ) : null}

      {/* The surface, and the ring the biscuit makes breaking it. */}
      <ellipse cx="160" cy={TEA_Y} rx="84" ry="13" fill="#6b3f16" opacity="0.95" />
      <ellipse cx="160" cy={TEA_Y - 1} rx="80" ry="11" fill="#9d5f24" opacity="0.75" />
      <ellipse
        data-ripple
        cx="160"
        cy={TEA_Y}
        rx="30"
        ry="5"
        fill="none"
        stroke="#5a3516"
        strokeWidth="1.4"
        opacity="0"
      />

      {/* The rim last of all, so the biscuit passes behind it. */}
      <ellipse cx="160" cy="150" rx="86" ry="14" fill="none" stroke="var(--art-ink)" strokeWidth="2" opacity="0.9" />

      {/* The timer, above the rim, once the biscuit is actually under. */}
      {timerSeconds != null ? (
        <text
          data-timer
          x="160"
          y="40"
          textAnchor="middle"
          fill="var(--color-tea)"
          fontSize="38"
          fontFamily={MONO}
          letterSpacing="1"
        >
          {timerSeconds.toFixed(1)}s
        </text>
      ) : null}
    </svg>
  );
}
