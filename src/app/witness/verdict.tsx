"use client";

import { useState, useTransition } from "react";
import { type WitnessResult, witnessDunk } from "@/app/actions";

/**
 * Two buttons and a name.
 *
 * The interesting part is what happens when you lose. Several strangers can
 * press at the same instant; exactly one ruling wins the claim in Postgres,
 * and until now the others simply watched the card disappear. The action
 * returns who got there first, and this says so.
 */
export function Verdict({ dunkId }: { dunkId: string }) {
  const [pending, start] = useTransition();
  const [by, setBy] = useState("");
  const [result, setResult] = useState<WitnessResult | null>(null);

  const rule = (verdict: "survived" | "lost") =>
    start(async () => setResult(await witnessDunk(dunkId, verdict, by)));

  if (result && !result.first) {
    return (
      <p className="border border-edge bg-sunk p-4 text-sm text-muted" role="status">
        <span className="text-tea">{result.ruledBy}</span> ruled on this one
        first
        {result.verdict ? (
          <>
            {" "}
            — they said it{" "}
            <span className={result.verdict === "survived" ? "text-survived" : "text-lost"}>
              {result.verdict === "survived" ? "held" : "broke"}
            </span>
          </>
        ) : null}
        . Only the first ruling resumes the run, but yours is on the record.
      </p>
    );
  }

  if (result?.first) {
    return (
      <p className="border border-tea/40 bg-tea/5 p-4 text-sm text-tea" role="status">
        Ruled. Your verdict resumed a workflow that had been parked for this
        moment, and the physics is about to say whether you were right.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <input
        value={by}
        maxLength={40}
        onChange={(e) => setBy(e.target.value)}
        placeholder="your name"
        aria-label="Your name"
        className="min-h-11 border border-edge bg-void px-3 py-2 text-sm outline-none placeholder:text-muted/60 focus:border-tea"
      />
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
