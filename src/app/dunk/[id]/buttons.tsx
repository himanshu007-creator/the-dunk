"use client";

import { useTransition } from "react";
import { abortDunk, chillTea } from "@/app/actions";

/**
 * Two ways to stop a run that is already in flight.
 *
 * The old labels were in-character but opaque: "I've lost my nerve" and
 * "The tea went cold" are jokes, not descriptions, and neither says what
 * pressing it will do. The joke is kept as the heading and the consequence
 * is spelled out underneath, which costs nothing and means nobody presses
 * one to find out.
 */
export function Interventions({ dunkId }: { dunkId: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <button
        disabled={pending}
        onClick={() => start(async () => void (await abortDunk(dunkId)))}
        className="min-h-12 border border-edge px-4 py-3 text-left transition-colors hover:border-lost hover:text-lost disabled:opacity-40"
      >
        <span className="block text-sm">Pull it out now</span>
        <span className="mt-1 block text-xs text-muted">
          Stops the run. No verdict, no certificate — this dunk is abandoned.
        </span>
      </button>

      <button
        disabled={pending}
        onClick={() => start(async () => void (await chillTea(dunkId)))}
        className="min-h-12 border border-edge px-4 py-3 text-left transition-colors hover:border-steam hover:text-steam disabled:opacity-40"
      >
        <span className="block text-sm">Let the tea go cold</span>
        <span className="mt-1 block text-xs text-muted">
          Voids the dunk. Cold tea proves nothing, so nothing is concluded.
        </span>
      </button>
    </div>
  );
}
