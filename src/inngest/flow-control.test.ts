import { describe, expect, it } from "vitest";
import { functions } from "./functions";
import { BENCH_KEY, PLAN_CEILING, SEATS, bench } from "./flow-control";

/**
 * The budget is load-bearing, so it is tested rather than trusted.
 *
 * Inngest refuses to register an app whose declared concurrency exceeds the
 * plan limit -- and refuses the whole app, not the offending function, so a
 * single bad number takes the entire site down in production. That happened
 * once already (The Registrar asked for 10 against a plan limit of 5) and it
 * was caught by a deploy failing, which is the most expensive place to catch
 * anything.
 *
 * These read the real function definitions, not a copy of the numbers.
 */

type Constraint = { scope?: string; key?: string; limit: number };

/** The concurrency array as actually declared on a registered function. */
function constraints(fn: (typeof functions)[number]): Constraint[] {
  const c = (fn as unknown as { opts?: { concurrency?: unknown } }).opts?.concurrency;
  if (c === undefined) return [];
  if (typeof c === "number") return [{ limit: c }];
  return (Array.isArray(c) ? c : [c]) as Constraint[];
}

const seatOf = (fn: (typeof functions)[number]) =>
  constraints(fn).find((x) => x.scope === "account" && x.key === BENCH_KEY);

describe("the shared bench", () => {
  it("seats every function, so the account is bounded and not just three of it", () => {
    const without = functions.filter((f) => seatOf(f) === undefined);
    expect(
      without.map((f) => (f as unknown as { opts: { id: string } }).opts.id)
    ).toEqual([]);
  });

  it("never lets the shared count reach the plan's ceiling", () => {
    // Each function checks the SHARED active count against its OWN limit, so
    // the highest limit anyone declares is the highest the count can reach.
    const highest = Math.max(...functions.map((f) => seatOf(f)?.limit ?? 0));
    expect(highest).toBeLessThan(PLAN_CEILING);
  });

  it("gives latency-critical work more seats than bulk work", () => {
    // The ordering IS the design: anything a person is waiting on outranks
    // anything they are not. If this inverts, the original bug comes back.
    expect(SEATS.dunk).toBeGreaterThan(SEATS.panel);
    expect(SEATS.registrar).toBeGreaterThan(SEATS.panel);
    expect(SEATS.capillary).toBeGreaterThan(SEATS.preview);
    expect(SEATS.panel).toBeGreaterThan(SEATS.preview);
  });

  it("puts every function on the same key, or there is no shared pool at all", () => {
    const keys = new Set(functions.map((f) => seatOf(f)?.key));
    expect([...keys]).toEqual([BENCH_KEY]);
  });

  it("stays inside Inngest's two-constraint maximum", () => {
    for (const fn of functions) {
      const id = (fn as unknown as { opts: { id: string } }).opts.id;
      expect(constraints(fn).length, id).toBeLessThanOrEqual(2);
    }
  });

  it("builds a seat the way a fixed CEL key has to be written", () => {
    // The outer quotes are the expression's; the inner ones make it a literal
    // rather than a path into the event. Getting this wrong silently creates
    // a per-event key, which is no limit at all.
    expect(bench(3)).toEqual({ scope: "account", key: '"the-apparatus"', limit: 3 });
  });
});
