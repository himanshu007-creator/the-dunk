"use client";

import { useEffect, useState } from "react";
import { nameAnswered, saveName } from "@/app/witness/name";

/**
 * Who is dunking, asked once, before the tea.
 *
 * The Apparatus has always had somewhere to put this -- `requestDunk` takes
 * a `dunkerName`, the event carries it, the dunk function writes it to the
 * row -- and nothing ever passed one. So every real dunk in the database is
 * anonymous, and a stranger ruling on your biscuit had no idea whose it was.
 *
 * It writes to the same key the judging bench reads, so a name given here
 * is the name on your rulings and the other way round. One person, one
 * name, whichever door they came in by.
 *
 * Skippable on purpose. A required field in front of the one button this
 * page exists for would cost more dunks than the names are worth, and the
 * whole thing already works without one -- the bench just says "a stranger".
 */
export function Introduce({ children }: { children: React.ReactNode }) {
  // Three states, and the third is why this is not a boolean: localStorage
  // does not exist until the browser has it, so "no name" and "do not know
  // yet" are different answers and only one of them should show a form.
  const [known, setKnown] = useState<boolean | null>(null);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    // Answered, not named: "dunk anonymously" is an answer, and asking again
    // next visit would make it a nag rather than a choice.
    setKnown(nameAnswered());
  }, []);

  if (known === null || known) {
    // min-h holds the space while the answer is unknown, so the page does
    // not jolt when it arrives a frame later.
    return <div className="min-h-[22rem]">{known ? children : null}</div>;
  }

  const take = (name: string) => {
    saveName(name.slice(0, 40));
    setKnown(true);
  };

  return (
    <section className="min-h-[22rem] border border-line p-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const n = draft.trim();
          take(n);
        }}
      >
        <label htmlFor="dunker-name" className="label">
          Before the tea, who are we dealing with?
        </label>
        <p className="mt-2 text-sm text-muted">
          It goes on the biscuit, so the stranger who rules on it knows whose
          it was. Asked once, then remembered — and it is the same name you
          rule under on the bench.
        </p>

        <input
          id="dunker-name"
          autoFocus
          value={draft}
          maxLength={40}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="your name"
          autoComplete="nickname"
          className="mt-4 min-h-11 w-full border border-edge bg-void px-3 py-2 text-sm outline-none placeholder:text-muted focus:border-tea"
        />

        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={!draft.trim()}
            className="min-h-11 border border-tea px-5 py-2 text-sm text-tea transition-colors hover:bg-tea/10 disabled:opacity-40"
          >
            Right then →
          </button>
          <button
            type="button"
            onClick={() => take("")}
            className="underline-draw min-h-11 text-sm text-muted hover:text-ink"
          >
            Dunk anonymously
          </button>
        </div>
      </form>
    </section>
  );
}
