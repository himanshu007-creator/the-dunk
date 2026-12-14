import { inngest } from "../client";
import { previewRequested } from "../events";
import { type Doctrine, assessDunk, biscuitById, safeDunkSeconds } from "@/lib/washburn";

/**
 * DAY 8 — debounce. Stop fiddling with the angle.
 *
 * Every movement of the temperature, duration or doctrine control fires an
 * event. A person deciding how to dunk a biscuit will move those controls
 * dozens of times in a few seconds, and computing a structural prediction for
 * each intermediate position is a waste of everybody's time, including theirs.
 *
 * Debounced per dunker, so one person's indecision never delays anybody else's.
 */
export const riskPreview = inngest.createFunction(
  {
    id: "structural-risk-preview",
    name: "Structural Risk Preview",
    triggers: [{ event: previewRequested }],
    debounce: { period: "3s", key: "event.data.dunkerId", timeout: "20s" },
  },
  async ({ event, step }) => {
    const { biscuitId, teaTempC, doctrine, seconds } = event.data;

    return await step.run("predict", () => {
      const biscuit = biscuitById(biscuitId);
      if (!biscuit) return { known: false as const };

      const outcome = assessDunk(biscuit, teaTempC, doctrine as Doctrine, seconds);
      const safe = safeDunkSeconds(biscuit, teaTempC, doctrine as Doctrine);

      return {
        known: true as const,
        biscuit: biscuit.name,
        safeSeconds: safe,
        integrity: outcome.integrity,
        survived: outcome.survived,
        advice:
          safe === 0
            ? `A ${biscuit.name} cannot be ${doctrine === "plunge" ? "plunged" : "dunked"} at this depth at all. It has exceeded its structural budget before any tea has wicked. There is no safe duration.`
            : outcome.survived
              ? `Predicted to hold. ${(safe - seconds).toFixed(2)} s of margin remaining.`
              : `Predicted loss at ${safe.toFixed(2)} s. You are ${(seconds - safe).toFixed(2)} s past that.`,
      };
    });
  }
);
