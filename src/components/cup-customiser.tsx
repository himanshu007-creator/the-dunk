"use client";

import { DEFAULT_CUP } from "@/components/teacup";

/**
 * Make the cup yours.
 *
 * Deliberately two controls and no more. The cup is already an SVG we draw,
 * so a colour here recolours real porcelain rather than tinting a photograph,
 * and the same two values ride along to the certificate at the end.
 */

export type Cup = { color: string; text: string };

export const DEFAULT_CUP_STATE: Cup = { color: DEFAULT_CUP, text: "" };

const KEY = "the-dunk:cup";

/** Remembered between visits, so you do not rebuild your cup every time. */
export function loadCup(): Cup {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_CUP_STATE;
    const parsed = JSON.parse(raw) as Partial<Cup>;
    return {
      color: typeof parsed.color === "string" ? parsed.color : DEFAULT_CUP,
      text: typeof parsed.text === "string" ? parsed.text.slice(0, 18) : "",
    };
  } catch {
    return DEFAULT_CUP_STATE;
  }
}

export function saveCup(cup: Cup) {
  try {
    localStorage.setItem(KEY, JSON.stringify(cup));
  } catch {
    // A refused write is not worth interrupting a dunk over.
  }
}

const SWATCHES: { hex: string; name: string }[] = [
  { hex: DEFAULT_CUP, name: "Porcelain" },
  { hex: "#e8d7c3", name: "Bone" },
  { hex: "#cfe0e6", name: "Delft" },
  { hex: "#cde3d2", name: "Celadon" },
  { hex: "#f1cfd4", name: "Rose" },
  { hex: "#e6d9f2", name: "Lilac" },
  { hex: "#f3dfae", name: "Buttercup" },
  { hex: "#2f3a40", name: "Slate" },
];

export function CupCustomiser({
  cup,
  onChange,
  disabled = false,
}: {
  cup: Cup;
  onChange: (cup: Cup) => void;
  disabled?: boolean;
}) {
  return (
    <section
      aria-labelledby="cup-customiser"
      className="mt-8 w-full max-w-sm border-t border-line pt-6"
    >
      <h2 id="cup-customiser" className="label">
        Make it your cup
      </h2>

      <div role="radiogroup" aria-label="Cup colour" className="mt-3 flex flex-wrap gap-2">
        {SWATCHES.map(({ hex, name }) => {
          const active = cup.color.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={name}
              title={name}
              disabled={disabled}
              onClick={() => onChange({ ...cup, color: hex })}
              style={{ background: hex }}
              className={`h-9 w-9 rounded-full border-2 transition-transform hover:scale-110 disabled:opacity-40 ${
                active ? "border-tea" : "border-edge"
              }`}
            />
          );
        })}
      </div>

      <label htmlFor="cup-text" className="label mt-5 block">
        Write on it <span className="normal-case tracking-normal">(optional)</span>
      </label>
      <input
        id="cup-text"
        type="text"
        maxLength={18}
        value={cup.text}
        disabled={disabled}
        placeholder="WORLD'S OKAYEST"
        onChange={(e) => onChange({ ...cup, text: e.target.value })}
        className="mt-2 w-full border border-edge bg-void px-3 py-2 text-sm outline-none placeholder:text-muted/50 focus:border-tea disabled:opacity-40"
      />
    </section>
  );
}
