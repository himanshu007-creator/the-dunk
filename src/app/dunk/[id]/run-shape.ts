/**
 * The shape of a run, as both the closed summary and the open timeline see
 * it.
 *
 * Plain TypeScript with no "use client" directive, deliberately. Every
 * export of a client module becomes a client reference, so a server
 * component importing `spoken` from run-timeline.tsx would not get the
 * function, it would get a proxy and a runtime error. The two readers of
 * this data are a server component and a client one, so the arithmetic they
 * share has to live somewhere that belongs to neither.
 */

export type StageRow = {
  stage: number;
  primitive: string;
  label: string;
  detail: string;
  startedAt: string | Date;
  durationMs: number | null;
};

/** Days that never fire. They hold for the whole run. */
export const STANDING = [6, 8, 10];

/** Anything longer than this is drawn as a break, not to scale. */
export const BREAK_MS = 15_000;

export const took = (ms: number | null) =>
  ms === null ? null : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;

/** Elapsed, spoken the way a person would say it. */
export function spoken(ms: number): string {
  if (ms < 1000) return `${ms} milliseconds`;
  if (ms < 90_000) return `${(ms / 1000).toFixed(1)} seconds`;
  return `${Math.round(ms / 60_000)} minutes`;
}

/**
 * The stages that actually executed, in the order they started.
 *
 * Not in numeric order: the day numbers are the contest's narrative, and the
 * real sequence is 2, 1, 3, 12, 5, 7, 9, 4, 11. A list sorted by number
 * would quietly claim an execution order that never happened.
 */
export const playedStages = (rows: StageRow[]) =>
  [...rows]
    .filter((r) => !STANDING.includes(r.stage))
    .sort((a, b) => +new Date(a.startedAt) - +new Date(b.startedAt));

/** Total time the run spent doing the things it recorded. */
export const elapsedOf = (played: StageRow[]) =>
  played.reduce((a, r) => a + (r.durationMs ?? 0), 0);
