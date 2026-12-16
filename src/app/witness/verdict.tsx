"use client";

import { useState, useTransition } from "react";
import { witnessDunk } from "@/app/actions";

export function Verdict({ dunkId }: { dunkId: string }) {
  const [pending, start] = useTransition();
  const [by, setBy] = useState("");
  const rule = (verdict: "survived" | "lost") =>
    start(async () => void (await witnessDunk(dunkId, verdict, by)));

  return (
    <div className="flex flex-wrap items-center gap-3">
      <input
        value={by}
        maxLength={40}
        onChange={(e) => setBy(e.target.value)}
        placeholder="your name"
        className="min-h-11 border border-edge bg-void px-3 py-2 text-sm outline-none placeholder:text-muted/60 focus:border-tea"
      />
      {/* Proper targets. These were text-xs with py-2 — far too small for
          what is now a primary destination off the landing page. */}
      <button
        disabled={pending}
        onClick={() => rule("survived")}
        className="min-h-12 flex-1 border border-survived/60 px-6 py-3 text-sm tracking-widest text-survived transition-all duration-200 hover:-translate-y-0.5 hover:border-survived hover:bg-survived/10 active:translate-y-0 disabled:opacity-40"
      >
        IT HELD
      </button>
      <button
        disabled={pending}
        onClick={() => rule("lost")}
        className="min-h-12 flex-1 border border-lost/60 px-6 py-3 text-sm tracking-widest text-lost transition-all duration-200 hover:-translate-y-0.5 hover:border-lost hover:bg-lost/10 active:translate-y-0 disabled:opacity-40"
      >
        IT BROKE
      </button>
    </div>
  );
}
