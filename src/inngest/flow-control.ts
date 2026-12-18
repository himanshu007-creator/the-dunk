/**
 * One bench, eight functions, and a ceiling nobody can cross.
 *
 * Inngest's free plan allows five concurrently *executing* steps across the
 * whole account. Not five runs: five steps running code. Paused runs are
 * free, which matters enormously here, because a dunk spends most of its life
 * parked at `step.waitForEvent` waiting for a stranger.
 *
 *   "step.sleep(), step.sleepUntil(), step.waitForEvent(), and step.invoke()
 *    do not use a slot while they wait."
 *
 * The trouble is the next sentence:
 *
 *   "When the sleeping run resumes, its next step must wait for a free slot
 *    if the limit is full."
 *
 * That sentence is a bug report. The Assay Panel fans out to twelve runs, one
 * per property. Twelve eligible steps against a ceiling of five means seven
 * of them queue -- and what queued behind them was The Dunk resuming from its
 * wait, which is the step that writes the verdict onto the page somebody is
 * sitting and watching. A dunker stared at "the Apparatus is working" while a
 * stranger in another browser had already ruled, because twelve panellists
 * were measuring aroma and the dunker was seventh in line behind them.
 *
 * Declaring a limit on four of the seven functions there were then did not
 * fix it. A limit
 * only binds the function that declares it, so three undeclared functions
 * could still take any free slot and the account as a whole was unbounded.
 *
 * ---------------------------------------------------------------------------
 *
 * So: one pool, shared by everything, and the pool is deliberately smaller
 * than the plan allows.
 *
 *   "Configure every function that uses the shared capacity with the same
 *    scope, key, and limit. Keep those settings in a shared constant so the
 *    functions agree on the ceiling."
 *
 * This file is that shared constant. Every function in src/inngest/functions
 * declares `bench(n)` as its first concurrency constraint, and they all name
 * the same account-scoped key, so there is one queue and not seven.
 *
 * ---------------------------------------------------------------------------
 *
 * The part that is actually clever, and the reason the seats differ:
 *
 *   "Functions with the same account key can set different limits, but each
 *    function checks the shared active count against its own limit."
 *
 * Read that twice. The *count* is shared; the *ceiling* is per function. So a
 * function with four seats keeps starting work until four steps are running,
 * while a function with two seats stops at two -- counting the same steps.
 *
 * That turns one key into a weighted semaphore. Past two busy slots the panel,
 * the ledger and the preview stand down on their own, and the two remaining
 * slots belong to the work a human is sitting in front of. No priority queue,
 * no second source of truth, no coordination between the functions at all:
 * they never speak to each other, they just read the same number and have
 * different opinions about when it is too high.
 *
 * And it cannot breach the plan. No function starts a step once the shared
 * count reaches its own limit; the largest limit here is SEATS.dunk; so the
 * count can never exceed that. Keep it below PLAN_CEILING and the ceiling is
 * unreachable by construction rather than by good behaviour. The spare slot
 * is for retries, which arrive without asking.
 *
 * The test in flow-control.test.ts enforces exactly that, so the budget
 * cannot drift later without something going red.
 */

/** What the plan allows: five concurrently executing steps, account-wide. */
export const PLAN_CEILING = 5;

/**
 * The key every function shares. A fixed key is a quoted string inside the
 * expression -- the outer quotes are CEL's, the inner ones are the literal.
 */
export const BENCH_KEY = '"the-apparatus"';

/**
 * Seats at the bench, weighted by who is waiting on the work.
 *
 * Not a tuning parameter. Each number answers one question: if the bench is
 * busy, should this function take the next free slot, or stand down for
 * something a person can see?
 */
export const SEATS = {
  /** Somebody is watching this one. It gets the whole bench if it needs it. */
  dunk: 4,
  /** A ruling is latency-critical too: a stranger is waiting on the response. */
  registrar: 3,
  /**
   * The Dunk is blocked on this. Starving it starves the dunk -- and at 3 it
   * was starving itself, queueing behind the very run that was waiting for
   * it. Level with `dunk`, which keeps the invariant below intact: the
   * largest seat here is still 4, still under PLAN_CEILING.
   */
  capillary: 4,
  /** Prose. Nobody has ever waited on an adjective. */
  kettle: 2,
  /** Batched writes. Being unhurried is the entire point of batching. */
  ledger: 2,
  /**
   * Twelve-wide bulk, and by volume the whole bench: one production window
   * held 100 runs, 60 of them panellists, for four dunks.
   *
   * I set this to 1 on the reasoning that nothing waits on the panel any
   * more, so it should stand aside for everything. Measured, that was wrong,
   * and wrong in an instructive way: starving a function does not reduce its
   * work, it stretches it. The queue wait went from 62s to 170s median, peak
   * 261s, and because the backlog never cleared, panel traffic was in flight
   * CONTINUOUSLY -- competing with every dunk that arrived -- instead of
   * bursting and getting out of the way. Capillary median went 1.4s -> 17.3s
   * against the identical test.
   *
   * The thing that actually made the panel cheap was deleting a step from it
   * (see assay-panel.ts), which halved its requests. Concurrency was never
   * the lever; request count was.
   *
   * Two, then, as before: enough to clear, still below `registrar` and
   * `dunk`, so it yields to anything a person is waiting on.
   */
  panel: 2,
  /** Telemetry for a debounce demonstration. It yields to everything. */
  preview: 1,
  /**
   * The Coroner, and the one seat that was wrong.
   *
   * The argument for one was that nobody waits on a death certificate. True
   * about priority, and the wrong conclusion, because of what the shared
   * count does to a small ceiling: a function with one seat may only start
   * when the shared active count is ZERO. Not "runs last" -- runs only on a
   * completely idle bench.
   *
   * Which, on a bench the panel keeps busy, is never. Measured: a window
   * with one FAILED dunk run and zero Coroner runs, and a dunk whose row
   * still read `assaying` forty minutes after Inngest recorded it FAILED.
   * The read-side fallback covered it, twelve minutes late, which is exactly
   * the friction this was supposed to remove.
   *
   * Four, then. It is one UPDATE against one row; a large ceiling lets it in
   * and there is nothing for it to hog. The thing that must always happen
   * cannot be the thing that yields to everything.
   */
  coroner: 4,
} as const;

/**
 * A seat at the bench, for the first slot of a function's `concurrency` array.
 *
 * Inngest allows a function two concurrency constraints. This is always the
 * first; the second, where a function has one, is its own per-dunk or
 * per-dunker rule.
 */
export const bench = (limit: number) =>
  ({ scope: "account", key: BENCH_KEY, limit }) as const;
