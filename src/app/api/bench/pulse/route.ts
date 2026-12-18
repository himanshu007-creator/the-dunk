import { awaitingWitness } from "@/db/queries";
import { dunkerId } from "@/lib/dunker";

/**
 * "Is there anything new on the bench?"
 *
 * Deliberately the same query the page renders from, with the same per-
 * browser exclusion, so the answer and the page can never disagree about
 * what is on the deck. A signature built any other way would differ from
 * the rendered one on every poll and refresh constantly -- which is the
 * behaviour this replaces, not an improvement on it.
 * No `export const dynamic`: cacheComponents rejects it. This one forces
 * itself anyway -- dunkerId() reads cookies(), which is a request-time API.
 */
export async function GET() {
  const rows = await awaitingWitness(12, await dunkerId()).catch(() => []);
  return new Response(rows.map((r) => r.id).join("|"), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
