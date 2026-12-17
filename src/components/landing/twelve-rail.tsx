import { TWELVE } from "@/lib/twelve";

/**
 * The machine room: all twelve primitives, with the configuration each one
 * actually runs.
 *
 * This used to be a pinned horizontal scroll and the main event of the page.
 * It now lives inside a disclosure, which is the right place for it — so it
 * is a plain grid. Pinning a ScrollTrigger inside a collapsed <details>
 * measures zero height and lands the pin in the wrong place; a grid has no
 * such failure mode and reads better when someone has deliberately opened it
 * to look something up.
 */
export function TwelveRail() {
  return (
    <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {/* min-w-0 on the card: a grid item's automatic minimum is its
          MIN-CONTENT, and these carry unbreakable tokens --
          `NonRetriableError`, `src/inngest/functions/dunk.ts`. At 320px that
          inflated the single column to 337px inside a 174px grid and gave the
          whole landing page a horizontal scrollbar. */}
      {TWELVE.map((rung) => (
        <li key={rung.day} className="panel-surface flex min-w-0 flex-col p-5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="label">Stage {rung.day} of 12</span>
            <a
              href={rung.doc}
              target="_blank"
              rel="noreferrer"
              className="underline-draw -my-1 inline-flex min-h-6 items-center text-xs text-tea"
            >
              docs →
            </a>
          </div>

          <h4 className="mt-2 break-words text-lg text-tea">{rung.primitive}</h4>
          <p className="mt-2 flex-1 text-sm text-muted">{rung.gag}</p>

          <code className="mt-4 block overflow-x-auto border-l-2 border-edge bg-sunk p-3 text-[0.7rem] leading-relaxed text-steam">
            {rung.config}
          </code>
          <p className="label mt-3 break-words normal-case tracking-normal">{rung.file}</p>
        </li>
      ))}
    </ol>
  );
}
