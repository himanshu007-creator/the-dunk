import { Inngest } from "inngest";

/**
 * The Apparatus.
 *
 * checkpointing.maxRuntime sits comfortably under the 300s maxDuration we
 * declare on the serve route, so a long dunk checkpoints with Inngest before
 * Vercel's function ceiling arrives rather than after it.
 */
export const inngest = new Inngest({
  id: "the-dunk",
  checkpointing: { maxRuntime: "240s" },
});
