import { NonRetriableError, RetryAfterError, invoke } from "inngest";
import { z } from "zod";
import { inngest } from "../client";
import { SEATS, bench } from "@/inngest/flow-control";
import {
  type Doctrine, biscuitById, criticalSoakMm, soakedMm, washburnCoefficient,
} from "@/lib/washburn";

/**
 * DAY 3 — step.invoke, with retries: 10.
 *
 * The Capillary Saturation Service is the flakiest dependency in the kitchen,
 * because measuring the hydraulic pore diameter of a baked crumb is genuinely
 * difficult and the instrument is genuinely unreliable. It fails about one
 * time in seven. Ten retries is not paranoia, it is experience.
 *
 * Invoked by the orchestrator rather than fired as an event, because the
 * orchestrator cannot proceed without the number: fan-out returns nothing,
 * and the dunk duration depends entirely on this result.
 */

/**
 * How often the instrument fails, and how long it sulks before it will try
 * again.
 *
 * Both numbers are here because this step was, by a long way, the slowest
 * thing in the Apparatus: 32 SECONDS on average across 78 production dunks,
 * a p90 of 117s and a worst case of 300s -- the invoke timeout -- while
 * every other stage in the same run finished in under 400ms.
 *
 * It took two goes to get right, and the first go had the wrong culprit.
 *
 * RETRY_AFTER_MS fixed the obvious half. A plain `throw` hands the retry
 * schedule to Inngest, whose backoff is exponential: correct for a real
 * dependency that is struggling, wrong for one that is a coin flip, because
 * there is nothing to back off FROM. Naming the delay caps the retry budget
 * at eleven seconds instead of five minutes.
 *
 * FAULT_RATE is the half that actually mattered, and the measurement that
 * found it is the one worth keeping. Take only the dunks that succeeded on
 * their FIRST attempt -- no retry, no backoff, none of the above involved:
 *
 *     n=69   min 391ms   median 1463ms   p90 9352ms   max 36497ms
 *
 * A measurement that never retried still took half a minute. So the cost is
 * not BETWEEN the attempts, it is IN each one. `step.invoke` is a whole
 * child run: Inngest schedules it, calls the worker, takes the answer,
 * resumes the parent, calls the worker again. Measured with nothing else in
 * flight that round-trip averages 2.3s, and Render's free single instance
 * is most of it.
 *
 * Which makes the fault rate the real lever, because a fault does not buy
 * one cheap retry -- it buys another entire round-trip. At 0.4 the expected
 * attempt count was 1.67, so the average dunk paid for two of them. At 0.15
 * it is 1.18, and the chance of needing three or more falls from 16% to
 * 2.2%.
 *
 * The gag survives: the instrument is still unreliable, retries: 10 is still
 * real and still fires. It just stopped charging the dunker two round-trips
 * for the privilege of watching a progress bar.
 */
const FAULT_RATE = 0.15;
const RETRY_AFTER_MS = 1_000;
/** Must match `retries` below: `attempt` is zero-based, so this is the last. */
const RETRIES = 10;

/**
 * The longest this service can legitimately take, for the caller's timeout.
 *
 * The parent used to hard-code "1m" and that number was wrong, in a way the
 * comment beside it admitted and shipped anyway: "the child exhausting its
 * eleven attempts and this invoke hitting its timeout are a race." They were,
 * and the race was lost in production -- Render's log has the instrument on
 * attempt 2 of 11 at 10:43:48 and the parent giving up at 10:44:22. The
 * biscuit was never measured because the caller stopped asking.
 *
 * So the caller imports this instead, and the two cannot drift apart again.
 *
 * The arithmetic, from observed executor behaviour: roughly four attempts run
 * per execution window, then the run is requeued about 28 s later. Eleven
 * attempts is therefore three windows and two requeues, plus RETRY_AFTER_MS
 * between attempts, plus a round-trip each -- Inngest to Render and back,
 * measured at about 2.3 s on the free instance, which is most of it.
 */
const ATTEMPTS = RETRIES + 1;
const PER_WINDOW = 4;
const REQUEUE_MS = 28_000;
const ROUND_TRIP_MS = 2_500;

export const WORST_CASE_MS =
  Math.ceil(ATTEMPTS / PER_WINDOW - 1) * REQUEUE_MS +
  ATTEMPTS * (RETRY_AFTER_MS + ROUND_TRIP_MS);

/**
 * The same number as an Inngest duration string, rounded up to the minute.
 *
 * Deliberately generous. Being late with a failure costs one dunker one wait;
 * being early with it throws away a measurement that was going to succeed.
 */
export const WORST_CASE = `${Math.ceil(WORST_CASE_MS / 60_000)}m`;

/** Pore structure refuses to be measured in a variety of documented ways. */
const INSTRUMENT_FAULTS = [
  "Porosimeter reports a negative pore volume. Again.",
  "Mercury intrusion curve is non-monotonic; the crumb appears to be exhaling.",
  "Sample holder has crumbs in it from the previous sample holder.",
  "Contact angle goniometer is reading the reflection of the ceiling light.",
  "The reference biscuit has been eaten by the lab.",
  "Thermocouple drifted mid-measurement; the tea is also measuring us.",
];

export const capillaryService = inngest.createFunction(
  {
    id: "capillary-saturation-service",
    name: "The Capillary Saturation Service",
    // Day 3: porous media are unreliable. Ten attempts is the documented minimum.
    retries: RETRIES,
    // The Dunk is blocked on this call, and an invoke holds no slot while it
    // waits -- so for as long as this runs, it is standing in for the dunk.
    // It gets nearly the whole bench for the same reason the dunk does.
    concurrency: [bench(SEATS.capillary)],
    triggers: [
      invoke(
        z.object({
          dunkId: z.string(),
          biscuitId: z.string(),
          teaTempC: z.number(),
          immersionMm: z.number(),
        })
      ),
    ],
  },
  async ({ event, step, attempt }) => {
    const { biscuitId, teaTempC, immersionMm } = event.data;

    const biscuit = biscuitById(biscuitId);
    if (!biscuit) {
      // Day 2: an unknown biscuit will never become a known biscuit by waiting.
      throw new NonRetriableError(
        `No such biscuit: "${biscuitId}". The Apparatus works from a catalogue, not from hope.`
      );
    }

    return await step.run("measure-capillary-front", () => {
      if (Math.random() < FAULT_RATE) {
        const fault = INSTRUMENT_FAULTS[Math.floor(Math.random() * INSTRUMENT_FAULTS.length)]!;

        // Day 2, the half of it that is not about biscuits: eleven failures
        // in a row is not a transient fault, it is a broken instrument. Say
        // so in words a dunker can read, and stop -- rather than letting the
        // retry budget run out and the parent die of an error message about
        // a goniometer.
        if (attempt >= RETRIES) {
          throw new NonRetriableError(
            `The Capillary Saturation Service failed ${RETRIES + 1} times running. ${fault} ` +
              "Without the Washburn coefficient there is no dunk to run, so this one stops here " +
              "and nobody will be asked to rule on it."
          );
        }

        // Day 2: the instrument is flaky, not overloaded. It names its own
        // retry delay rather than letting exponential backoff decide.
        throw new RetryAfterError(
          `Capillary measurement failed (attempt ${attempt + 1} of ${RETRIES + 1}): ${fault}`,
          RETRY_AFTER_MS
        );
      }

      return {
        /** Washburn coefficient k, where the wetting front L(t) = sqrt(k*t). */
        washburnK: washburnCoefficient(biscuit, teaTempC),
        /** Soaked overhang the biscuit can carry before it snaps, mm. */
        criticalMm: criticalSoakMm(biscuit),
        /** Soaked overhang the instant it touches the tea, mm. */
        initialSoakMm: soakedMm(biscuit, teaTempC, 0, immersionMm),
        attemptsTaken: attempt + 1,
      };
    });
  }
);
