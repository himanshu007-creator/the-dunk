/**
 * Twelve marks, one per primitive.
 *
 * Drawn rather than animated: inline SVG in the same ink-on-paper style as
 * biscuit-marks.tsx, stroked with `currentColor` so the theme carries them
 * into lamplight for free, and `vector-effect="non-scaling-stroke"` so a mark
 * set at 16px and one set at 40px have the same weight of line.
 *
 * Each one is a diagram of what the primitive does, not a decoration:
 * step.run is a chain of completed links, debounce is a burst collapsing to
 * one, batching is five arrivals becoming one write. At 18px you read the
 * silhouette; at 40px you read the argument.
 *
 * No Lottie. Twelve players and ~120KB to illustrate a list that already has
 * numbers on it would be the wrong trade, and a Lottie file does not know
 * what colour the page is.
 */

const S = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  vectorEffect: "non-scaling-stroke",
} as const;

/** Day 1 - step.run. Links in a chain, each one closed behind you. */
const StepRun = (
  <g {...S}>
    <rect x="3" y="9" width="7" height="6" rx="1.5" />
    <rect x="14" y="9" width="7" height="6" rx="1.5" />
    <path d="M10 12h4" />
    <path d="M5 12l1.3 1.4L8.2 10.6" />
    <path d="M16 12l1.3 1.4 1.9-2.8" />
  </g>
);

/** Day 2 - NonRetriableError. The loop, cut. */
const NonRetriable = (
  <g {...S}>
    <path d="M18.5 9a7 7 0 1 0 1 5" />
    <path d="M19.4 5.6v3.6h-3.6" />
    <path d="M8 8.5l8 7" />
  </g>
);

/** Day 3 - step.invoke. Out to another machine, and an answer back. */
const Invoke = (
  <g {...S}>
    <rect x="2.5" y="8" width="6.5" height="8" rx="1.5" />
    <rect x="15" y="8" width="6.5" height="8" rx="1.5" />
    <path d="M9.5 10.5h5" />
    <path d="M12.8 8.8l1.9 1.7-1.9 1.7" />
    <path d="M14.5 14.5h-5" />
    <path d="M11.2 12.8l-1.9 1.7 1.9 1.7" />
  </g>
);

/** Day 4 - step.waitForEvent. Parked, holding its place, costing nothing. */
const WaitForEvent = (
  <g {...S}>
    <circle cx="12" cy="12" r="7.5" />
    <path d="M12 7.6V12l3 1.9" />
    <path d="M3.2 4.6l2.6 2" />
    <path d="M20.8 4.6l-2.6 2" />
  </g>
);

/** Day 5 - sleepUntil + cancelOn. A scheduled moment, and the escape from it. */
const SleepCancel = (
  <g {...S}>
    <rect x="3" y="5.5" width="13" height="13" rx="2" />
    <path d="M3 9.5h13" />
    <path d="M6.8 3.5v3M12.2 3.5v3" />
    <path d="M14.8 14.8l5.4 5.4M20.2 14.8l-5.4 5.4" />
  </g>
);

/** Day 6 - concurrency. Four lanes, two of them open. */
const Concurrency = (
  <g {...S}>
    <path d="M3 6.5h18M3 12h18M3 17.5h18" opacity="0.35" />
    <rect x="4" y="4.6" width="8" height="3.8" rx="1" />
    <rect x="4" y="10.1" width="12" height="3.8" rx="1" />
    <rect x="4" y="15.6" width="5" height="3.8" rx="1" opacity="0.4" />
  </g>
);

/** Day 7 - throttle. A wide flow, narrowed, then even again. */
const Throttle = (
  <g {...S}>
    <path d="M2.5 6.5h7l2.5 5.5-2.5 5.5h-7" />
    <path d="M14.5 12h7" />
    <circle cx="12" cy="12" r="1.5" />
    <path d="M17.6 9.9l1.9 2.1-1.9 2.1" />
  </g>
);

/** Day 8 - debounce. A burst of taps, collapsed to one. */
const Debounce = (
  <g {...S}>
    <path d="M3 16.5v-3M6 16.5v-5.5M9 16.5v-3.5M12 16.5v-6" opacity="0.5" />
    <path d="M3 19.5h18" />
    <path d="M19 16.5V5.5" />
    <path d="M15.4 8.4l3.6-3.4 3.4 3.4" transform="translate(-2.4 0)" />
  </g>
);

/** Day 9 - fan-out. One event becomes twelve. */
const FanOut = (
  <g {...S}>
    <circle cx="4.5" cy="12" r="2.2" />
    <path d="M6.9 11.2l5-4.4M6.9 12h5M6.9 12.8l5 4.4" />
    <circle cx="13.6" cy="6.3" r="1.5" />
    <circle cx="13.6" cy="12" r="1.5" />
    <circle cx="13.6" cy="17.7" r="1.5" />
    <path d="M17 6.3h4M17 12h4M17 17.7h4" opacity="0.45" />
  </g>
);

/** Day 10 - priority. Something cold jumps the queue. */
const Priority = (
  <g {...S}>
    <rect x="3" y="15" width="18" height="4.5" rx="1.2" opacity="0.4" />
    <path d="M7.5 15V9.5M12 15V6.5M16.5 15v-9" opacity="0.4" />
    <path d="M12 2.8v8.4" />
    <path d="M9 5.8l3-3 3 3" />
  </g>
);

/** Day 11 - batchEvents. Five arrivals, one write. */
const Batch = (
  <g {...S}>
    <path d="M3 5.5h5M3 9h5M3 12.5h5M3 16h5M3 19.5h5" opacity="0.55" />
    <path d="M9 12.5h4" />
    <path d="M11.4 10.8l1.9 1.7-1.9 1.7" />
    <rect x="14.5" y="8.5" width="7" height="8" rx="1.5" />
    <path d="M16.6 11.6h2.8M16.6 13.9h2.8" opacity="0.55" />
  </g>
);

/** Day 12 - experiment + score. Two variants, one of them scored later. */
const Experiment = (
  <g {...S}>
    <path d="M9.5 3v5.4L4.6 17a2 2 0 0 0 1.7 3h11.4a2 2 0 0 0 1.7-3l-4.9-8.6V3" />
    <path d="M8.2 3h7.6" />
    <path d="M6.9 13.4h10.2" opacity="0.55" />
    <circle cx="10.4" cy="16.6" r="0.9" />
    <circle cx="14" cy="17.5" r="0.7" />
  </g>
);

/** By day, so a rung looks up its own mark without a second lookup table. */
export const PRIMITIVE_MARKS: Record<number, React.ReactNode> = {
  1: StepRun,
  2: NonRetriable,
  3: Invoke,
  4: WaitForEvent,
  5: SleepCancel,
  6: Concurrency,
  7: Throttle,
  8: Debounce,
  9: FanOut,
  10: Priority,
  11: Batch,
  12: Experiment,
};

/**
 * One mark, sized. Always `aria-hidden`: every one of these sits beside the
 * primitive's real name in text, so announcing it twice would only be noise.
 */
export function PrimitiveMark({
  day,
  className = "",
}: {
  day: number;
  className?: string;
}) {
  const mark = PRIMITIVE_MARKS[day];
  if (!mark) return null;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} role="presentation">
      {mark}
    </svg>
  );
}
