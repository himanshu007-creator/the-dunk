"use client";

import { useId, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { PrimitiveMark } from "@/components/primitive-marks";
import {
  BREAK_MS,
  STANDING,
  type StageRow,
  elapsedOf,
  playedStages,
  spoken,
  took,
} from "./run-shape";
import type { Rung } from "@/lib/twelve";

export type { StageRow };

/**
 * The run, as it actually happened.
 *
 * What this replaces was an ordered list, 1 to 12, which told three small
 * lies the live data does not support:
 *
 *   1. It implied the twelve ran in order. They do not. Measured on a real
 *      dunk, the fan-out (stage 9) starts at 5.9 s and the sleep (stage 5)
 *      at 41.0 s. Numbering is the contest's narrative order, not the
 *      machine's execution order, and a list cannot show the difference.
 *   2. It listed stages 6, 8 and 10 as things that happen at a moment. They
 *      are standing constraints. They never fire, they simply hold, for the
 *      whole run. They are drawn under the track, not on it.
 *   3. It gave every stage the same visual weight. One step took 128 ms and
 *      another took 34,627 ms. Nine of the twelve are rounding error against
 *      the wait, and that is the single most interesting fact about the run.
 *
 * So: ordered by when it started, widths proportional to how long it took.
 *
 * The wait is drawn as a break in the axis rather than to scale. It is about
 * nine tenths of the elapsed time and it costs nothing, because a run parked
 * at waitForEvent holds no concurrency slot. Scaling it honestly would leave
 * every other stage sub-pixel, which trades one distortion for a worse one;
 * breaking the axis and labelling the break says the same thing and keeps the
 * other nine readable.
 */

/** Below this, a bar would be thinner than its own border. */
const MIN_PERCENT = 6;

export function RunTimeline({ rungs, rows }: { rungs: Rung[]; rows: StageRow[] }) {
  const uid = useId();
  const root = useRef<HTMLDivElement>(null);
  // Opens on the longest stage rather than on nothing. An empty panel was
  // the tallest thing in the section, and the stage worth reading first is
  // always the one that took the longest.
  const longest = rows.reduce<StageRow | null>(
    (best, r) => ((r.durationMs ?? 0) > (best?.durationMs ?? -1) ? r : best),
    null
  );
  const [open, setOpen] = useState<number | null>(longest?.stage ?? null);

  const byDay = new Map(rungs.map((r) => [r.day, r]));

  // The honest order: when it started, not what it is numbered.
  const played = playedStages(rows);

  // Widths. A long wait is capped rather than scaled, and the cap is stated
  // on the bar itself so nobody reads the chart as a lie.
  const weights = played.map((r) => Math.min(r.durationMs ?? 0, BREAK_MS) || 1);
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const widths = weights.map((w) => Math.max(MIN_PERCENT, (w / total) * 100));
  const scale = 100 / widths.reduce((a, b) => a + b, 0);

  const elapsed = elapsedOf(played);
  const waited = played
    .filter((r) => (r.durationMs ?? 0) >= BREAK_MS)
    .reduce((a, r) => a + (r.durationMs ?? 0), 0);

  useGSAP(
    () => {
      if (!root.current) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const bars = root.current.querySelectorAll("[data-bar]");
      if (reduced) {
        gsap.set(bars, { scaleX: 1, opacity: 1 });
        return;
      }
      // Left to right, in the order it happened, because that is the point.
      gsap.fromTo(
        bars,
        { scaleX: 0, opacity: 0.2 },
        {
          scaleX: 1,
          opacity: 1,
          duration: 0.42,
          ease: "power2.out",
          stagger: 0.07,
          transformOrigin: "left center",
        }
      );
    },
    { dependencies: [played.length], scope: root }
  );

  if (played.length === 0) {
    return (
      <p className="border border-line p-4 text-sm text-muted">
        No stage has reported yet. The Apparatus writes a row the moment each
        one fires, so this fills in as the run moves.
      </p>
    );
  }

  const current = open === null ? null : byDay.get(open);
  const currentRow = open === null ? null : played.find((r) => r.stage === open);

  return (
    <div ref={root}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="label">The run, in the order it happened</p>
        <p className="text-xs tabular-nums text-muted">
          {played.length} stages &middot; {spoken(elapsed)} elapsed
        </p>
      </div>

      {/*
        The track, which is two layouts wearing one piece of markup.

        On a wide screen a stage's width IS its duration, read left to right.
        At 390px that falls apart: nine proportional bars leave the short ones
        about 23px wide, under the WCAG 2.2 target minimum, with the mark
        clipped and "11" truncated to "1" -- a chart that lies by rounding.

        So below 768px each stage is a full-width row and the proportion moves
        into a tint behind it: same order, same ratios, legible labels. One
        set of elements, one CSS variable, no second component, and the
        keyboard and screen-reader paths are identical in both.

        The breakpoint is md and not sm because it was measured: at 640px
        the narrowest bar came out 23px, one pixel under WCAG 2.2's 24px
        target minimum. At 768px it is 29px.
      */}
      <div className="mt-3 flex w-full flex-col gap-1 md:flex-row md:gap-[2px]" role="list">
        {played.map((r, i) => {
          const broken = (r.durationMs ?? 0) >= BREAK_MS;
          const isOpen = open === r.stage;
          const pct = `${widths[i] * scale}%`;
          return (
            <button
              key={r.stage}
              type="button"
              role="listitem"
              data-bar
              aria-expanded={isOpen}
              aria-controls={`${uid}-detail`}
              onClick={() => setOpen(isOpen ? null : r.stage)}
              // The width is the duration, less the 2px gap that sits
              // beside it: nine bars summing to 100% plus eight gaps
              // overflowed the track by 16px and clipped the last stage.
              style={{ "--w": pct } as React.CSSProperties}
              title={`Stage ${r.stage} — ${r.primitive} — ${took(r.durationMs) ?? "running"}`}
              className={`group relative flex w-full min-h-11 shrink-0 items-center gap-2 overflow-hidden border px-2 py-1.5 text-left transition-colors md:min-h-[72px] md:w-[calc(var(--w)_-_2px)] md:flex-col md:items-stretch md:justify-between md:gap-0 md:px-1.5 ${
                isOpen
                  ? "border-tea bg-tea/15"
                  : "border-edge hover:border-tea hover:bg-tea/5"
              }`}
            >
              {/* The proportion, on mobile only, as a tint behind the row. */}
              <span
                aria-hidden="true"
                style={{ width: pct }}
                className="absolute inset-y-0 left-0 bg-tea/10 md:hidden"
              />

              <span className="relative z-1 text-[10px] leading-none tabular-nums text-muted md:order-first md:w-full md:text-left">
                {r.stage}
              </span>

              <PrimitiveMark
                day={r.stage}
                className="relative z-1 h-5 w-5 shrink-0 text-tea md:mx-auto"
              />

              {/* The name only fits on a phone, where the row is full width. */}
              <span className="relative z-1 truncate text-xs text-ink md:hidden">
                {r.primitive}
              </span>

              <span className="relative z-1 ml-auto shrink-0 text-[10px] leading-none tabular-nums text-muted md:ml-0 md:w-full md:text-right">
                {/* On a desktop bar, only where the figure actually fits:
                    a truncated duration is worse than none. */}
                <span className="md:hidden">{took(r.durationMs) ?? "running"}</span>
                <span className="hidden md:inline">
                  {widths[i] * scale > 12 ? (took(r.durationMs) ?? "") : ""}
                </span>
              </span>

              {/* The break, drawn as a break: a hatched edge where the axis
                  stops being to scale. Only where the axis is to scale. */}
              {broken ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 right-0 hidden w-2 bg-[repeating-linear-gradient(45deg,transparent_0_3px,var(--color-edge)_3px_4px)] md:block"
                />
              ) : null}

              <span className="sr-only">
                Stage {r.stage}, {r.primitive}, took{" "}
                {r.durationMs === null ? "an unrecorded time" : spoken(r.durationMs)}
                {broken ? ", drawn shortened" : ""}
              </span>
            </button>
          );
        })}
      </div>

      {waited > 0 ? (
        <p className="mt-2 text-xs text-muted">
          {/* The hatch only exists on the wide layout, so only the wide
              layout is told about it. */}
          <span className="hidden md:inline">
            The hatched edge is the axis giving up.{" "}
          </span>
          {spoken(waited)} of this run was spent parked at{" "}
          <code className="text-steam">waitForEvent</code> holding no
          concurrency slot, which is most of the elapsed time and none of the
          cost. It is drawn shortened; to scale, everything else would vanish.
        </p>
      ) : null}

      {/* What was true for the whole run, rather than true at a moment. */}
      <ul className="mt-4 flex flex-wrap gap-2">
        {STANDING.map((day) => {
          const rung = byDay.get(day);
          if (!rung) return null;
          const isOpen = open === day;
          return (
            <li key={day}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`${uid}-detail`}
                onClick={() => setOpen(isOpen ? null : day)}
                className={`flex min-h-8 items-center gap-1.5 border px-2 py-1 text-xs transition-colors ${
                  isOpen ? "border-tea text-tea" : "border-edge text-muted hover:border-tea hover:text-tea"
                }`}
              >
                <PrimitiveMark day={day} className="h-3.5 w-3.5 shrink-0" />
                {rung.primitive}
                <span className="text-[10px] text-muted">in force</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted">
        Those three never fired. They are conditions that held for the whole
        run, which is why they are under the track and not on it.
      </p>

      {/* One detail panel, under the track, rather than twelve expanded rows. */}
      <div id={`${uid}-detail`} className="mt-4">
        {current ? (
          /*
           * Three labelled things, in this order, and the order is the fix.
           *
           * It used to lead with the generic line about the primitive and
           * end with a config snippet, unlabelled. On a biscuit that HELD,
           * that read:
           *
           *   A biscuit at the bottom of the tea is not a transient fault.
           *   One Chocolate Digestive. Tea at 58 C ... accepted.
           *   throw new NonRetriableError("The biscuit has structurally failed...")
           *
           * -- three sentences, no labels, and the last one looks exactly
           * like a report of something that happened to this biscuit. It
           * did not happen. It is a line of configuration that was never
           * reached. So: what happened here first and in ink, what the
           * primitive is for second and quieter, and the source line under
           * a heading that says it is source.
           */
          <div key={current.day} className="border border-line p-4">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="tnum text-xs text-muted">
                Stage {current.day} of 12
              </span>
              <span className="tnum text-xs text-tea">
                {currentRow
                  ? (took(currentRow.durationMs) ?? "still running")
                  : "never fired"}
              </span>
              {/* min-h-6 on both: the second of these measured 35x16, which
                  is under WCAG 2.5.8's 24px minimum target size, and it is
                  the smallest thing on the page by some way. */}
              <span className="ml-auto flex items-center gap-3">
                <a
                  className="inline-flex min-h-6 items-center text-tea hover:underline"
                  href={current.doc}
                >
                  {current.primitive}
                </a>
                {current.altDoc ? (
                  <a
                    className="inline-flex min-h-6 items-center text-xs text-steam hover:underline"
                    href={current.altDoc}
                  >
                    docs &rarr;
                  </a>
                ) : null}
              </span>
            </div>

            <p className="label mt-4">What happened on this dunk</p>
            <p className="mt-1.5 text-sm text-ink">
              {currentRow
                ? currentRow.detail
                : "Nothing, and that is the point. This one never ran: it is a condition that held over the whole run, so there is no moment to report."}
            </p>

            <p className="label mt-4">What {current.primitive} is for</p>
            <p className="mt-1.5 text-sm text-muted">{current.gag}</p>

            <p className="label mt-4">The line that configures it</p>
            <code className="mt-1.5 block overflow-x-auto text-xs text-steam">
              {current.config}
            </code>
            <p className="mt-1 text-xs text-muted">{current.file}</p>
          </div>
        ) : (
          <p className="border border-dashed border-edge p-4 text-sm text-muted">
            Pick a stage to see what it did on this dunk, what it cost, and the
            line of configuration that caused it.
          </p>
        )}
      </div>
    </div>
  );
}
