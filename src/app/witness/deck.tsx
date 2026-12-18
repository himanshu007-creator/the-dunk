"use client";

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Draggable, InertiaPlugin, gsap, useGSAP } from "@/lib/gsap";
import { type WitnessResult, witnessDunk } from "@/app/actions";
import { Refresh } from "@/app/refresh";
import { loadMine, loadName, nameAnswered, saveName } from "./name";

/**
 * The bench, as a deck you can throw.
 *
 * Three things here are load-bearing and none of them are the swipe.
 *
 * ONE DRAGGABLE, ON A SLOT THAT NEVER UNMOUNTS. useGSAP with a non-empty
 * dependency list does NOT revert its context on a dependency change, only
 * on unmount, so creating a Draggable per card stacks a new instance on the
 * element every advance while the old listeners stay bound. And GSAP stamps
 * `touch-action` as an inline style during enable(), which cannot take
 * effect mid-gesture -- a Draggable built on a just-mounted node has not
 * stamped it in time. So the slot is permanent and only its contents change.
 *
 * SWIPE IS NEVER THE ONLY WAY. WCAG 2.5.1 names swiping explicitly and says
 * keyboard operability is not sufficient; 2.5.7 wants a single-pointer path;
 * 2.5.2 wants an abort. The two buttons below the card discharge the first
 * two, and snapping back when you release under the threshold discharges the
 * third. Nothing commits on the way down, only on release.
 *
 * THE COMMIT IS DEFERRED, BECAUSE IT CANNOT BE TAKEN BACK. witnessDunk
 * claims the row in one shot and sends the event that resumes a run parked
 * at step.waitForEvent; you cannot un-resume a durable run. So a ruling sits
 * here, undoable, until the next ruling displaces it or the page goes away.
 * That makes "reversible" literally true instead of a retraction record, and
 * it needs no timer -- a disappearing undo is a time limit, and WCAG 2.2.1
 * would then want it adjustable.
 */

export type DeckCase = {
  id: string;
  /** For the live region. Never the verdict: that is what is being judged. */
  label: string;
  card: ReactNode;
};

type Verdict = "survived" | "lost";
type Pending = { id: string; verdict: Verdict; label: string };

/** Fraction of the card's width that commits. Platform swipe-to-dismiss uses
    half the container; phone card decks use a quarter of the screen. */
const COMMIT_FRACTION = 0.35;
/** px per second. Above Android's 120dp/s escape floor, and the value
    react-tinder-card actually ships. */
const FLICK = 500;
const TILT_PER_PX = 0.06;
const TILT_MAX = 14;

export function Deck({ cases }: { cases: DeckCase[] }) {
  const [name, setName] = useState<string | null>(null);
  /**
   * The verdict the name form is holding, not merely "a form is open".
   *
   * `rule()` used to `return` before filing anything, so the tap that raised
   * the form was thrown away and you had to rule on the same card twice. The
   * verdict rides in the state instead, and lands the moment the question is
   * answered.
   */
  const [asking, setAsking] = useState<Verdict | null>(null);
  const [draft, setDraft] = useState("");
  /**
   * The ids this session has ruled on, rather than how many.
   *
   * It was `cursor`, an index, and `remaining = pool.slice(cursor)`. The
   * index survives a refresh and the list does not: Refresh calls
   * router.refresh(), a new `cases` arrives with the cards you just ruled on
   * removed and any new arrival added, and the index now points into a
   * different list. Rule on three, let a refresh land on a bench of two, and
   * `slice(3)` is empty -- so the deck announced the bench was clear while
   * two biscuits sat waiting, until somebody reloaded and reset it to 0.
   * That is the "judge page hangs, I have to refresh it" report.
   *
   * Ids do not have that problem. Whatever the server sends back, the cards
   * this person has already dealt with are the ones named here.
   */
  const [ruled, setRuled] = useState<ReadonlySet<string>>(() => new Set());
  const [pending, setPending] = useState<Pending | null>(null);
  const [said, setSaid] = useState("");
  const [beaten, setBeaten] = useState<WitnessResult | null>(null);
  const [sending, setSending] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [mine, setMine] = useState<string[]>([]);

  const slot = useRef<HTMLDivElement>(null);
  const stamp = useRef<HTMLDivElement>(null);
  const done = useRef<HTMLParagraphElement>(null);

  // The name is remembered after the first ruling, so the bench stops
  // asking who you are on every card. The list of this browser's own dunks
  // is read in the same pass -- both live in localStorage, which only exists
  // after hydration, so neither can be a render-time default.
  useEffect(() => {
    setName(loadName() || null);
    setMine(loadMine());
  }, []);

  // The server has already withheld this viewer's dunks by cookie. This
  // catches the one case SQL cannot see: a browser whose cookie was cleared
  // but whose localStorage was not, which the server now reads as a stranger.
  const pool = useMemo(
    () => (mine.length === 0 ? cases : cases.filter((c) => !mine.includes(c.id))),
    [cases, mine]
  );

  const remaining = useMemo(
    () => pool.filter((c) => !ruled.has(c.id)),
    [pool, ruled]
  );
  const current = remaining[0];

  // Send a ruling that has run out of road. Deliberately fire-and-forget on
  // the hide path: a page going away is not a moment to await anything.
  const flush = useCallback(async (p: Pending) => {
    setSending(true);
    try {
      const res = await witnessDunk(p.id, p.verdict, loadName() || "a stranger");
      // Several people can press at the same instant. Exactly one ruling
      // wins the claim in Postgres and the rest are told so.
      if (!res.first) setBeaten(res);
    } catch {
      setSaid("That ruling could not be sent. The biscuit is still waiting.");
    } finally {
      setSending(false);
    }
  }, []);

  // A pending ruling must not be lost because somebody closed the tab.
  useEffect(() => {
    if (!pending) return;
    const go = () => {
      if (document.visibilityState === "hidden") void flush(pending);
    };
    document.addEventListener("visibilitychange", go);
    window.addEventListener("pagehide", go);
    return () => {
      document.removeEventListener("visibilitychange", go);
      window.removeEventListener("pagehide", go);
    };
  }, [pending, flush]);

  /** File a ruling. Shared by the buttons, the swipe, and the name form. */
  const commit = useCallback(
    (c: DeckCase, verdict: Verdict, left: number) => {
      // Ruling again closes the window on the last one.
      setPending((prev) => {
        if (prev) void flush(prev);
        return { id: c.id, verdict, label: c.label };
      });
      setRuled((prev) => new Set(prev).add(c.id));
      setSaid(
        `Ruled ${verdict === "survived" ? "it held" : "it broke"} on ${c.label}. ` +
          `${left} left to rule on.`
      );
    },
    [flush]
  );

  const rule = useCallback(
    (verdict: Verdict) => {
      const c = remaining[0];
      if (!c) return;
      // nameAnswered(), not loadName(). loadName() is falsy for the empty
      // string that "Dunk anonymously" writes on /play, so someone who chose
      // anonymity there was asked again here -- in front of a form with no
      // way out. witnessDunk already files `loadName() || "a stranger"`, so
      // the bench could always take an anonymous judge; only this gate could
      // not. What matters is whether the question has been PUT, not whether
      // the answer was a name.
      if (!nameAnswered()) {
        setAsking(verdict);
        return;
      }
      commit(c, verdict, remaining.length - 1);
    },
    [remaining, commit]
  );

  const undo = () => {
    if (!pending || sending) return;
    // Put that exact card back, not "whichever one is one position earlier".
    setRuled((prev) => {
      const next = new Set(prev);
      next.delete(pending.id);
      return next;
    });
    setSaid(`Took back the ruling on ${pending.label}.`);
    setPending(null);
  };

  const sendNow = () => {
    if (!pending) return;
    void flush(pending);
    setPending(null);
    setSaid("Ruling sent.");
  };

  // Left and right rule the card.
  //
  // Bound on the document, which for ArrowUp/ArrowDown would be hostile --
  // they scroll the page and a screen reader's browse mode moves by them.
  // Left and right do neither on a vertically scrolling page, which is the
  // whole reason this pair is the safe one to take. Still yields to any
  // modifier and to anything being typed into.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable]")) return;
      if (asking) return;
      e.preventDefault();
      rule(e.key === "ArrowRight" ? "survived" : "lost");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [rule, asking]);

  // Keep the drag handlers off the React render cycle. They are built once,
  // so they must read through a ref or they close over an empty `ruled` set
  // forever, and every swipe rules on the card that was first at mount.
  const live = useRef({ rule, hasName: false, any: false });
  live.current = { rule, hasName: Boolean(name), any: Boolean(current) };

  useGSAP(
    () => {
      const card = slot.current;
      if (!card) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      // The slot is mounted for the life of the deck, even while the queue
      // is empty, so this runs exactly once and the instance outlives every
      // card that passes through it.

      const width = () => card.getBoundingClientRect().width || 320;
      const settle = () =>
        gsap.to(card, { x: 0, rotation: 0, duration: 0.45, ease: "back.out(1.4)" });

      const fly = (dir: 1 | -1) =>
        gsap.to(card, {
          x: dir * (window.innerWidth + width()),
          rotation: dir * 24,
          duration: 0.42,
          ease: "power2.in", // continues the throw rather than reaching
          onComplete() {
            live.current.rule(dir > 0 ? "survived" : "lost");
            gsap.set(card, { x: 0, rotation: 0 });
            d.update();
          },
        });

      const [d] = Draggable.create(card, {
        type: "x",
        // GSAP stamps touch-action: pan-y itself for type:"x". Writing our
        // own would be overridden by its inline style anyway.
        zIndexBoost: false, // else it writes z-index from 1000 up and the stack dies
        dragClickables: false, // the card holds a <Link> to the full dunk
        cursor: "grab",
        activeCursor: "grabbing",
        // Pause the six-second poll: a refresh landing mid-drag re-renders
        // the card out from under the finger.
        onPress: () => setDragging(true),
        onRelease: () => setDragging(false),
        // No inertia. Velocity is tracked regardless once InertiaPlugin is
        // registered, and turning it on makes GSAP tween x underneath us.
        onDrag() {
          gsap.set(card, {
            rotation: gsap.utils.clamp(-TILT_MAX, TILT_MAX, this.x * TILT_PER_PX),
          });
          const t = COMMIT_FRACTION * width();
          card.dataset.verdict = this.x > 0 ? "survived" : "lost";
          if (stamp.current) {
            gsap.set(stamp.current, {
              // Hold at zero until the drag is past jitter, then ramp.
              opacity: gsap.utils.clamp(0, 1, (Math.abs(this.x) - 0.15 * t) / (0.85 * t)),
            });
          }
        },
        onDragEnd() {
          const vx = InertiaPlugin.getVelocity(card, "x"); // px/second
          const dx = this.x;
          const past = Math.abs(dx) > COMMIT_FRACTION * width();
          // A hard flick BACK toward centre must not commit, so the signs
          // have to agree.
          const flick = Math.abs(vx) > FLICK && Math.sign(vx) === Math.sign(dx);
          gsap.to(stamp.current, { opacity: 0, duration: 0.2 });
          if (past || flick) fly(dx > 0 ? 1 : -1);
          else settle();
        },
      });
    },
    { scope: slot } // no dependencies: one instance for the life of the deck
  );

  // When the deck empties, focus has to land somewhere real.
  useEffect(() => {
    if (!current && ruled.size > 0) done.current?.focus();
  }, [current, ruled]);

  if (asking) {
    return (
      <NameGate
        draft={draft}
        setDraft={setDraft}
        onDone={(n) => {
          saveName(n);
          setName(n || null);
          const held = asking;
          setAsking(null);
          // The tap that raised this form was a verdict. Honour it.
          const c = remaining[0];
          if (held && c) commit(c, held, remaining.length - 1);
        }}
      />
    );
  }

  return (
    <div className="mt-6">
      {/* Two seconds, not six. A dunk now reaches the bench about twenty
          seconds after it is thrown, so a six-second poll was the slowest
          part of the whole pipeline from the judge's side. Refresh pauses
          itself mid-drag and while a ruling is in flight, and it catches up
          the instant the tab comes back, so the faster cadence costs a
          request only while somebody is actually looking at the bench. */}
      <Refresh
        pulse="/api/bench/pulse"
        // The deck as rendered, in the order the query returned it. The
        // route rebuilds the same list, so this only moves when the bench
        // actually does.
        signature={cases.map((c) => c.id).join("|")}
        everyMs={2000}
        stop={dragging || pending !== null || sending}
      />

      {/* Rendered always and starting empty. A live region injected with its
          content already in it is the single commonest reason one never
          announces anything. */}
      <div role="status" className="sr-only">
        {said}
      </div>

      <section aria-label={`Biscuit to rule on, ${remaining.length} waiting`} hidden={!current}>
        <div className="relative">
          {/* The cards behind, as edges only. Rendering the next card's
              contents would duplicate every id and heading in the DOM, and
              the panel surface is 92% opaque so it would show through the
              card being judged. A deck shows depth, not the next hand. */}
          {remaining.length > 1 ? (
            <div
              aria-hidden="true"
              className="panel-surface pointer-events-none absolute inset-0 -z-10 translate-y-2 scale-[0.98]"
            />
          ) : null}
          {remaining.length > 2 ? (
            <div
              aria-hidden="true"
              className="panel-surface pointer-events-none absolute inset-0 -z-20 translate-y-4 scale-[0.96] opacity-70"
            />
          ) : null}

          {/* THE SLOT. Mounted for the life of the deck; only its contents
              change. See the note on the Draggable above. */}
          <div
            ref={slot}
            className="group relative border border-line bg-panel p-4"
            data-verdict="survived"
          >
            <div
              ref={stamp}
              aria-hidden="true"
              className="label pointer-events-none absolute right-4 top-4 z-10 border-2 px-3 py-1 text-base opacity-0 group-data-[verdict=lost]:border-lost group-data-[verdict=lost]:text-lost group-data-[verdict=survived]:border-survived group-data-[verdict=survived]:text-survived"
            >
              <span className="hidden group-data-[verdict=survived]:inline">held</span>
              <span className="hidden group-data-[verdict=lost]:inline">broke</span>
            </div>
            {current?.card}
          </div>
        </div>

        {/* Outside the card, and they persist across every advance, so focus
            is never removed from under the keyboard. */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => rule("lost")}
            className="min-h-12 flex-1 border border-lost/60 px-6 py-3 text-sm tracking-widest text-lost transition-colors hover:border-lost hover:bg-lost/10"
          >
            IT BROKE
          </button>
          <button
            type="button"
            onClick={() => rule("survived")}
            className="min-h-12 flex-1 border border-survived/60 px-6 py-3 text-sm tracking-widest text-survived transition-colors hover:border-survived hover:bg-survived/10"
          >
            IT HELD
          </button>
        </div>
        <Guide waiting={remaining.length} />
      </section>

      {!current ? (
        <p
          ref={done}
          tabIndex={-1}
          className="border border-line p-4 text-sm text-muted outline-none"
        >
          {ruled.size > 0
            ? "That is everything waiting. Thank you for ruling."
            : "Nothing is waiting. Every biscuit has been observed."}
        </p>
      ) : null}

      {pending ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 border border-edge bg-sunk p-3 text-sm">
          <span className="text-muted">
            Ruled{" "}
            <span className={pending.verdict === "survived" ? "text-survived" : "text-lost"}>
              {pending.verdict === "survived" ? "it held" : "it broke"}
            </span>{" "}
            on {pending.label}.
          </span>
          <button
            type="button"
            onClick={undo}
            disabled={sending}
            className="ml-auto min-h-9 border border-edge px-3 py-1.5 text-xs text-ink transition-colors hover:border-tea hover:text-tea disabled:opacity-40"
          >
            Undo
          </button>
          {!current ? (
            <button
              type="button"
              onClick={sendNow}
              disabled={sending}
              className="min-h-9 border border-tea px-3 py-1.5 text-xs text-tea transition-colors hover:bg-tea/10 disabled:opacity-40"
            >
              {sending ? "sending…" : "Send it"}
            </button>
          ) : null}
        </div>
      ) : null}

      {beaten && !beaten.first ? (
        <p className="mt-3 border border-edge bg-sunk p-3 text-sm text-muted">
          <span className="text-tea">{beaten.ruledBy}</span> got to that one
          first. Only the first ruling resumes the run, but yours is on the
          record.
        </p>
      ) : null}
    </div>
  );
}

/**
 * How to rule without reaching for the mouse.
 *
 * Shown only where a keyboard is actually likely: (hover: hover) and
 * (pointer: fine) together mean a mouse or trackpad, which in practice means
 * a laptop. A phone gets told to throw the card instead, because arrow keys
 * are not a thing it has.
 *
 * The keycaps are aria-hidden -- the two buttons above carry the real
 * semantics, and a screen reader announcing a picture of a key twice helps
 * nobody. One sr-only sentence names the shortcut in words.
 */
function Guide({ waiting }: { waiting: number }) {
  return (
    <div className="mt-3 text-center text-xs text-muted">
      <p className="sr-only">
        You can also press the left arrow key to rule that it broke, or the
        right arrow key to rule that it held.
      </p>

      <div
        aria-hidden="true"
        className="hidden items-center justify-center gap-5 desk:flex"
      >
        <span className="inline-flex items-center gap-2">
          <Key d="M13 4 L7 10 L13 16" />
          <span className="text-lost">it broke</span>
        </span>
        <span className="text-edge">·</span>
        <span className="inline-flex items-center gap-2">
          <span className="text-survived">it held</span>
          <Key d="M7 4 L13 10 L7 16" />
        </span>
      </div>

      {/* Touch has no arrow keys; it has a thumb. */}
      <p aria-hidden="true" className="desk:hidden">
        Throw the card: left if it broke, right if it held.
      </p>

      <p className="mt-1.5">{waiting} waiting.</p>
    </div>
  );
}

/** One engraved keycap, drawn rather than typed, so it keeps the plate's line. */
function Key({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 20 20" className="h-6 w-6 shrink-0" role="presentation">
      <rect
        x="0.75"
        y="0.75"
        width="18.5"
        height="18.5"
        rx="2"
        fill="var(--color-sunk)"
        stroke="var(--color-edge)"
        strokeWidth="1"
      />
      <path
        d={d}
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function NameGate({
  draft,
  setDraft,
  onDone,
}: {
  draft: string;
  setDraft: (s: string) => void;
  onDone: (name: string) => void;
}) {
  return (
    <form
      className="mt-6 border border-edge bg-sunk p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const n = draft.trim();
        if (n) onDone(n.slice(0, 40));
      }}
    >
      <label htmlFor="witness-name" className="label">
        Before you rule, who are you?
      </label>
      <p className="mt-1 text-sm text-muted">
        It goes on the record beside your verdict. Asked once, then
        remembered &mdash; and you can decline.
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <input
          id="witness-name"
          autoFocus
          value={draft}
          maxLength={40}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="your name"
          className="min-h-11 flex-1 border border-edge bg-void px-3 py-2 text-sm outline-none placeholder:text-muted focus:border-tea"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="min-h-11 border border-tea px-5 py-2 text-sm text-tea transition-colors hover:bg-tea/10 disabled:opacity-40"
        >
          Right then
        </button>
      </div>

      {/* The way out. There was none: a submit disabled on an empty field and
          an `if (n)` behind it, so anyone who declined to be named simply
          could not rule. The record takes "a stranger" perfectly well. */}
      <button
        type="button"
        onClick={() => onDone("")}
        className="mt-3 inline-flex min-h-11 items-center text-sm text-muted underline decoration-dotted underline-offset-4 hover:text-ink"
      >
        Rule anonymously
      </button>
    </form>
  );
}
