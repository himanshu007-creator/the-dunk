"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { inngest } from "@/inngest/client";
import {
  dunkAborted,
  dunkRequested,
  dunkWitnessed,
  previewRequested,
  teaWentCold,
} from "@/inngest/events";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { dunks } from "@/db/schema";
import { dunkerId } from "@/lib/dunker";
import { biscuitById, clampDepthMm } from "@/lib/washburn";
import { isMappable } from "@/lib/atlas";

/** Day 1–12. Everything downstream hangs off this one event. */
export async function requestDunk(input: {
  biscuitId: string;
  teaTempC: number;
  requestedSeconds: number;
  /** Where the dunker stopped the swinging hand, in mm. */
  requestedDepthMm: number;
  dunkerName?: string;
  cupColor?: string;
  cupText?: string;
}) {
  if (!biscuitById(input.biscuitId)) {
    throw new Error(`No such biscuit: ${input.biscuitId}`);
  }
  const dunkId = `dunk_${randomUUID().slice(0, 12)}`;
  await inngest.send(
    dunkRequested.create({
      dunkId,
      dunkerId: await dunkerId(),
      biscuitId: input.biscuitId,
      teaTempC: input.teaTempC,
      requestedSeconds: input.requestedSeconds,
      requestedDepthMm: clampDepthMm(input.requestedDepthMm),
      ...(input.dunkerName ? { dunkerName: input.dunkerName } : {}),
      ...(await originCountry()),
      ...(input.cupColor ? { cupColor: input.cupColor } : {}),
      ...(input.cupText ? { cupText: input.cupText } : {}),
    })
  );
  return dunkId;
}

/**
 * The one piece of geography we keep, and the only one we are given.
 *
 * Vercel sets `x-vercel-ip-country` at the edge; nowhere else does. Local
 * development and the Render worker both see nothing, which is correct and
 * not worth papering over -- a dunk with no country is a route the map
 * cannot draw, and that is better than a guess placed in the Atlantic.
 *
 * Country code only. No IP is read and none is stored.
 */
async function originCountry(): Promise<{ country?: string }> {
  const code = (await headers()).get("x-vercel-ip-country");
  return isMappable(code) ? { country: code.toUpperCase() } : {};
}

/** Day 5 — you lost your nerve. */
export async function abortDunk(dunkId: string) {
  await inngest.send(dunkAborted.create({ dunkId, dunkerId: await dunkerId() }));
}

/** Day 5 + 10 — the tea is void, and voiding it is itself urgent. */
export async function chillTea(dunkId: string) {
  await inngest.send(teaWentCold.create({ dunkId, dunkerId: await dunkerId() }));
}

/** What happened to a ruling: it counted, or somebody got there first. */
export type WitnessResult =
  | { first: true }
  | { first: false; ruledBy: string; verdict: "survived" | "lost" | null };

/** Day 4 + 12 — the ruling, which is also the experiment's score. */
export async function witnessDunk(
  dunkId: string,
  verdict: "survived" | "lost",
  witnessedBy: string
): Promise<WitnessResult> {
  const by = witnessedBy.slice(0, 40) || "a stranger";

  // One statement decides the race.
  //
  // Postgres is the only arbiter both racers can see, so let it rule rather
  // than trusting whichever HTTP request reaches Inngest first. Under READ
  // COMMITTED the second writer blocks on the row lock, re-evaluates this
  // WHERE against the committed row, finds `verdict` is no longer null and
  // matches nothing. No transaction, no SELECT ... FOR UPDATE, no advisory
  // lock, no second source of truth.
  // The same cookie the dunk was filed under. It costs nothing here and it
  // is the only thing that can answer "what have I ruled on?" later: the
  // name beside it is typed, and two strangers called Sam are two strangers.
  const me = await dunkerId();

  // The other end of the arc. Written here rather than carried on an event
  // because this action already owns the row -- the verdict is written
  // synchronously right here, so the judge's country costs nothing extra.
  const { country: witnessCountry } = await originCountry();

  const [claimed] = await db
    .update(dunks)
    .set({
      verdict,
      witnessedBy: by,
      witnessedById: me,
      witnessedAt: new Date(),
      ...(witnessCountry ? { witnessCountry } : {}),
    })
    .where(and(eq(dunks.id, dunkId), isNull(dunks.verdict)))
    .returning({ id: dunks.id });

  const first = Boolean(claimed);

  await inngest.send(
    dunkWitnessed.create(
      { dunkId, verdict, witnessedBy: by, first },
      // The same person double-clicking sends this id twice and Inngest drops
      // the duplicate. Two DIFFERENT people racing produce different ids and
      // both arrive, which is the point: the claim above sorts them out.
      // Different problems, different tools, and they compose.
      { id: `witness:${dunkId}:${by}` }
    )
  );

  revalidatePath("/witness");
  revalidatePath(`/dunk/${dunkId}`);

  if (first) return { first: true };

  // Beaten. Say by whom, rather than letting the card vanish.
  const [winner] = await db
    .select({ by: dunks.witnessedBy, verdict: dunks.verdict })
    .from(dunks)
    .where(eq(dunks.id, dunkId))
    .limit(1);

  return {
    first: false,
    ruledBy: winner?.by ?? "somebody",
    verdict: (winner?.verdict as "survived" | "lost" | null) ?? null,
  };
}

/**
 * Day 8. Fired on every slider nudge and collapsed by debounce.
 *
 * Swallows its own failure, which none of the actions above do.
 *
 * This one is a demonstration of debouncing, not a step in anybody's dunk:
 * it fires on mount and on every nudge of a control, and nothing on the page
 * reads its result. When it throws -- and with no INNGEST_EVENT_KEY set,
 * inngest.send() throws on the first call -- Next.js answers the Server
 * Action request with a 500, so simply opening /play logged a server error
 * on a page that was working perfectly well. A failure nobody is waiting on
 * should not be reported to somebody who is not waiting for it.
 *
 * The sends that matter still throw. Losing a preview costs a debounce
 * demonstration; losing a dunk costs the dunk.
 */
export async function previewDunk(input: {
  biscuitId: string;
  teaTempC: number;
  seconds: number;
  immersionMm: number;
}) {
  try {
    await inngest.send(previewRequested.create({ dunkerId: await dunkerId(), ...input }));
  } catch (e) {
    console.error("preview not sent", e);
  }
}

