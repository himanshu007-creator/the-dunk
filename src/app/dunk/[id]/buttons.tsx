"use client";

import { useTransition } from "react";
import { abortDunk, chillTea } from "@/app/actions";

export function Interventions({ dunkId }: { dunkId: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap gap-3">
      <button
        disabled={pending}
        onClick={() => start(async () => void (await abortDunk(dunkId)))}
        className="border border-line px-3 py-2 text-xs text-muted hover:border-lost hover:text-lost disabled:opacity-40"
      >
        I lost my nerve (cancelOn)
      </button>
      <button
        disabled={pending}
        onClick={() => start(async () => void (await chillTea(dunkId)))}
        className="border border-line px-3 py-2 text-xs text-muted hover:border-steam hover:text-steam disabled:opacity-40"
      >
        The tea went cold (cancelOn)
      </button>
    </div>
  );
}
