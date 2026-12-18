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
 * difficult and the instrument is genuinely unreliable. It fails roughly two
 * times in five. Ten retries is not paranoia, it is experience.
 *
 * Invoked by the orchestrator rather than fired as an event, because the
 * orchestrator cannot proceed without the number: fan-out returns nothing,
 * and the dunk duration depends entirely on this result.
 */

/**
 * How often the instrument fails, and how long it sulks before it will try
 * again.
 *
 * The fault rate is the gag and it stays. The DELAY is what went wrong: a
 * plain `throw` hands the retry schedule to Inngest, whose backoff is
 * exponential. That is right for a real flaky dependency -- backing off is
 * how you stop hammering something that is struggling -- and badly wrong
 * here, because this instrument is not struggling. It is a coin flip. There
 * is nothing to back off FROM, so every doubling was time the dunker spent
 * watching "measuring the biscuit" for no reason at all.
 *
 * Measured across 78 production dunks before this changed: this one step
 * averaged 32 SECONDS, with a p90 of 117s and a worst case of 300s, which is
 * the invoke timeout -- while every other stage in the same run finished in
 * under 400ms. Seven dunks never got past it.
 *
 * Naming the delay instead caps the whole retry budget at eleven seconds,
 * and the common case at about half a second.
 */
const FAULT_RATE = 0.4;
const RETRY_AFTER_MS = 1_000;
/** Must match `retries` below: `attempt` is zero-based, so this is the last. */
const RETRIES = 10;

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
