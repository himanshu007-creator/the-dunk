import Link from "next/link";
import { Teacup } from "@/components/teacup";
import { biscuitById } from "@/lib/washburn";

/**
 * The apparatus as a printed plate, and a door to the real one.
 *
 * This used to be a live DunkStage. A playable hero sounds right and reads
 * wrong: it fetched a biscuit before the page had finished arriving, it put a
 * swinging hand and a counting number next to a headline that wanted to be
 * read, and the two calls to action underneath were competing with a toy.
 *
 * So it is a figure now. It steams, because the cup in the drawing is hot and
 * that is the one thing a still drawing cannot say; the steam comes from
 * Teacup itself and already stops under prefers-reduced-motion. Everything
 * else holds still. Hovering or tabbing to it says what it is for.
 *
 * No state, no effect, no request. A server component.
 */
export function Plate() {
  // A fixed biscuit, so nothing has to be fetched to draw the page. The
  // Apparatus still chooses yours at random when you go through the door.
  const biscuit = biscuitById("digestive") ?? null;

  return (
    <Link
      href="/play"
      aria-label="Dunk a biscuit"
      className="group relative block w-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tea"
    >
      <Teacup
        biscuit={biscuit}
        tempC={82}
        phase="ready"
        soak={0}
        showArm
        guideMm={null}
        timerSeconds={null}
        className="w-full select-none"
      />

      {/* Focus has to do what hover does, or the affordance is mouse-only.
          aria-hidden because the link above already carries the name. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center bg-void/55 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
      >
        <span className="label border border-tea bg-void px-5 py-3 !text-base !text-tea">
          Play now →
        </span>
      </span>
    </Link>
  );
}
