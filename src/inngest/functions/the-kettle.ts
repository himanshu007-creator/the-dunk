import Groq from "groq-sdk";
import { RetryAfterError } from "inngest";
import { eq } from "drizzle-orm";
import { inngest } from "../client";
import { SEATS, bench } from "@/inngest/flow-control";
import { db, dunks } from "@/db";
import { narrationRequested } from "../events";

/**
 * DAY 7 — throttle. A kettle boils only so fast.
 *
 * The Apparatus asks a language model for one sentence about the fate of one
 * biscuit. The rate limit is not decorative: Groq's free tier allows 30
 * requests and 8,000 tokens per minute, and tokens are the binding constraint,
 * not requests. Four per ten seconds keeps the Apparatus inside it even when a
 * crowd arrives, and queues the rest rather than failing them.
 *
 * Throttle rather than concurrency, because the limit is a rate over time, not
 * a number of things happening at once.
 */
export const theKettle = inngest.createFunction(
  {
    id: "the-kettle",
    name: "The Kettle",
    triggers: [{ event: narrationRequested }],
    throttle: { limit: 4, period: "10s", burst: 2 },
    // Throttle bounds how often this starts, not how many run at once: a
    // burst of 2 against a slow Groq call is two slots held for seconds.
    // Two seats, because nobody has ever waited on an adjective.
    concurrency: [bench(SEATS.kettle)],
  },
  async ({ event, step }) => {
    const { dunkId, biscuitName, verdict, soakedMm, criticalMm, doctrine } = event.data;

    const narration = await step.run("narrate", async () => {
      const apiKey = process.env.GROQ_API_KEY;

      // ponytail: no key, no drama. The Apparatus has a house style and can
      // fall back to it, which also keeps local development free.
      if (!apiKey) {
        return verdict === "survived"
          ? `The ${biscuitName} held. ${soakedMm.toFixed(1)} mm soaked against a limit of ${criticalMm.toFixed(1)} mm. It was closer than anyone would like.`
          : `The ${biscuitName} did not hold. ${soakedMm.toFixed(1)} mm soaked against a limit of ${criticalMm.toFixed(1)} mm. It is in the tea, and it is staying there.`;
      }

      const groq = new Groq({ apiKey });

      try {
        const res = await groq.chat.completions.create({
          model: "openai/gpt-oss-120b",
          temperature: 0.8,
          max_completion_tokens: 70,
          messages: [
            {
              role: "system",
              content:
                "You are the official recorder of a biscuit-dunking apparatus. Write exactly one dry, deadpan sentence recording the fate of the biscuit, in the register of a maritime accident report. Never use exclamation marks. Never address the reader.",
            },
            {
              role: "user",
              content: `${biscuitName}; ${doctrine} doctrine; soaked ${soakedMm.toFixed(1)}mm of a ${criticalMm.toFixed(1)}mm limit; outcome ${verdict}.`,
            },
          ],
        });

        return res.choices[0]?.message?.content?.trim() ?? "The record is silent on this biscuit.";
      } catch (err: unknown) {
        const status = (err as { status?: number })?.status;

        // Day 2: a rate limit is not a failure, it is a request to come back.
        // Retrying immediately would spend the next window's budget too.
        if (status === 429) {
          const retryAfter = Number(
            (err as { headers?: Record<string, string> })?.headers?.["retry-after"] ?? 20
          );
          throw new RetryAfterError(
            "The Kettle has not reboiled. Narration deferred.",
            Number.isFinite(retryAfter) ? retryAfter * 1000 : 20_000
          );
        }
        throw err;
      }
    });

    await step.run("record-narration", async () => {
      await db.update(dunks).set({ narration }).where(eq(dunks.id, dunkId));
    });

    return { narration };
  }
);
