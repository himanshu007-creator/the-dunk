import { channel } from "inngest/realtime";
import { z } from "zod";

/**
 * The live feed the contraption animates against.
 *
 * Stage pings are published non-durably with `inngest.realtime.publish()`
 * rather than `step.realtime.publish()`. They are cosmetic: a ping lost to a
 * retry costs a frame of animation, not correctness, and a durable publish
 * would cost a step execution each. Twelve stages times every run is not a
 * sensible way to spend a 50,000 execution budget on cartoon frames.
 */
export const dunkChannel = channel({
  name: (dunkId: string) => `dunk:${dunkId}`,
  topics: {
    /** Which of the twelve stages the Apparatus is presently on. */
    stage: {
      schema: z.object({
        day: z.number(),
        primitive: z.string(),
        stage: z.string(),
        detail: z.string(),
        at: z.string(),
      }),
    },
    /** The fate of the biscuit, once known. */
    verdict: {
      schema: z.object({
        verdict: z.enum(["survived", "lost", "unobserved"]),
        soakedMm: z.number(),
        criticalMm: z.number(),
        doctrine: z.string(),
        narration: z.string().optional(),
      }),
    },
  },
});

/** The Apparatus as a whole: counters everybody on the site can see. */
export const apparatusChannel = channel({
  name: "apparatus",
  topics: {
    tally: {
      schema: z.object({
        dunksAttempted: z.number(),
        biscuitsLost: z.number(),
        latestBiscuit: z.string(),
        latestVerdict: z.string(),
      }),
    },
  },
});
