"use client";

import { useState, useTransition } from "react";
import { witnessDunk } from "@/app/actions";

export function Verdict({ dunkId }: { dunkId: string }) {
  const [pending, start] = useTransition();
  const [by, setBy] = useState("");
  const rule = (verdict: "survived" | "lost") =>
    start(async () => void (await witnessDunk(dunkId, verdict, by)));

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        value={by}
        maxLength={40}
        onChange={(e) => setBy(e.target.value)}
        placeholder="your name"
        className="border border-line bg-void px-2 py-1 text-xs outline-none placeholder:text-muted/60 focus:border-tea"
      />
      <button
        disabled={pending}
        onClick={() => rule("survived")}
        className="border border-survived/60 px-3 py-1 text-xs text-survived hover:bg-survived/10 disabled:opacity-40"
      >
        SURVIVED
      </button>
      <button
        disabled={pending}
        onClick={() => rule("lost")}
        className="border border-lost/60 px-3 py-1 text-xs text-lost hover:bg-lost/10 disabled:opacity-40"
      >
        LOST
      </button>
    </div>
  );
}
