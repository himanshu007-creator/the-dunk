import { NonRetriableError, invoke } from "inngest";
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
    retries: 10,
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
      if (Math.random() < 0.4) {
        const fault = INSTRUMENT_FAULTS[Math.floor(Math.random() * INSTRUMENT_FAULTS.length)];
        throw new Error(`Capillary measurement failed (attempt ${attempt + 1}): ${fault}`);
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
