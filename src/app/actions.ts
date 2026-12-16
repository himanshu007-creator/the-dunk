"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { inngest } from "@/inngest/client";
import {
  dunkAborted,
  dunkRequested,
  dunkWitnessed,
  previewRequested,
  teaWentCold,
} from "@/inngest/events";
import { dunkerId } from "@/lib/dunker";
import { biscuitById, clampDepthMm } from "@/lib/washburn";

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
      ...(input.cupColor ? { cupColor: input.cupColor } : {}),
      ...(input.cupText ? { cupText: input.cupText } : {}),
    })
  );
  return dunkId;
}

/** Day 5 — you lost your nerve. */
export async function abortDunk(dunkId: string) {
  await inngest.send(dunkAborted.create({ dunkId, dunkerId: await dunkerId() }));
}

/** Day 5 + 10 — the tea is void, and voiding it is itself urgent. */
export async function chillTea(dunkId: string) {
  await inngest.send(teaWentCold.create({ dunkId, dunkerId: await dunkerId() }));
}

/** Day 4 + 12 — the ruling, which is also the experiment's score. */
export async function witnessDunk(
  dunkId: string,
  verdict: "survived" | "lost",
  witnessedBy: string
) {
  await inngest.send(
    dunkWitnessed.create({ dunkId, verdict, witnessedBy: witnessedBy.slice(0, 40) || "a stranger" })
  );
  revalidatePath("/witness");
  revalidatePath(`/dunk/${dunkId}`);
}

/** Day 8 — fired on every slider nudge and collapsed by debounce. */
export async function previewDunk(input: {
  biscuitId: string;
  teaTempC: number;
  seconds: number;
  immersionMm: number;
}) {
  await inngest.send(previewRequested.create({ dunkerId: await dunkerId(), ...input }));
}

