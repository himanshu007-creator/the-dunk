import { pulseOf, pulseSignature } from "@/db/queries";

/**
 * "Has anything changed?" — the cheapest possible answer.
 *
 * A route handler rather than a Server Action on purpose: Next re-renders the
 * current route after every Server Action and hands back a fresh RSC payload,
 * which is the exact cost this exists to avoid. A plain GET is invisible to
 * the Router Cache.
 *
 * text/plain, not JSON. The client only ever compares it to a string.
 * No `export const dynamic`: cacheComponents rejects the config outright,
 * and it is not needed. Uncached data access already runs at request time,
 * and a dynamic segment with no generateStaticParams cannot be prerendered.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/pulse/[id]">) {
  const { id } = await ctx.params;
  const pulse = await pulseOf(id).catch(() => null);
  return new Response(pulseSignature(pulse), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
