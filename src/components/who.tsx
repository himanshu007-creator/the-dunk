import type { Standing } from "@/db/queries";

/**
 * A person's name, with their record behind it.
 *
 * No "use client", no fetch, no state: the four numbers are already in the
 * markup, and hover and focus are CSS. A tooltip that has to go and ask the
 * server what it says is a tooltip that is empty for the first 300ms of
 * every hover, which is most hovers.
 *
 * It is a <button> rather than a <span> for two reasons. Hover does not
 * exist on a phone, and a button is the one thing that is reachable by tap
 * AND by Tab -- tapping moves focus to it, which opens the card through the
 * same `group-focus-within` that the keyboard uses, and tapping away blurs
 * it shut. It also makes the bench safe: the cards are swipe-to-rule, and
 * GSAP's Draggable is configured `dragClickables: false`, so a press that
 * lands on a button is not the start of a verdict.
 *
 * The group is NAMED. The bench card is already a `group`, driving the
 * held/broke stamp off `group-data-[verdict]`, and an unnamed group here
 * would be a second one inside it.
 */
export function Who({
  name,
  standing,
  /** Shown when the only thing linking these rulings to this person is the name. */
  uncertain = false,
  className = "",
}: {
  name: string | null | undefined;
  standing: Standing | undefined;
  uncertain?: boolean;
  className?: string;
}) {
  const who = name?.trim();

  // Nobody to introduce. Anonymous dunks are still perfectly good dunks, so
  // this reads as a description rather than a gap.
  if (!who) return <span className={`text-muted ${className}`}>a stranger</span>;
  if (!standing) return <span className={className}>{who}</span>;

  const { dunked, saved, judged, rightly } = standing;

  return (
    <span className="group/who relative inline-block">
      <button
        type="button"
        // py-1.5/-my-1.5 grows the hit area without moving the text: a name
        // sits inside a sentence, so it is exempt from WCAG 2.5.8's 24px
        // minimum, and measured 99x16 anyway -- which is exempt and still
        // mean on a thumb. The negative margin gives the line its height back.
        className={`-my-1.5 cursor-help py-1.5 underline decoration-dotted decoration-from-font underline-offset-4 ${className}`}
      >
        {who}
      </button>

      <span
        role="tooltip"
        className="pointer-events-none absolute left-0 top-full z-30 mt-2 hidden w-56 border border-line bg-panel p-3 shadow-lg group-focus-within/who:block group-hover/who:block"
      >
        <span className="label block">{who}</span>
        <StandingGrid standing={standing} className="mt-2 grid-cols-2 gap-x-3 gap-y-2" />
        {uncertain ? (
          <span className="mt-2 block text-[0.6875rem] leading-snug text-muted">
            Matched by name: rulings made before the bench kept identities
            cannot be told from another person&apos;s with the same name.
          </span>
        ) : null}
      </span>
    </span>
  );
}

/**
 * The four numbers, laid out once.
 *
 * Shared by the hover card and the top of /history so the two can never
 * drift into disagreeing about what "saved" counts. Spans rather than divs
 * throughout: the hover card lives inside a <button>, and a <div> there is
 * invalid HTML that React will happily render and the browser will reflow
 * into something else.
 */
export function StandingGrid({
  standing,
  className = "",
}: {
  standing: Standing;
  className?: string;
}) {
  const { dunked, saved, judged, rightly } = standing;
  return (
    <span className={`grid ${className}`}>
      <Stat n={dunked} of="dunked" />
      <Stat n={saved} of="saved" sub={dunked > 0 ? `of ${dunked}` : undefined} />
      <Stat n={judged} of="judged" />
      <Stat n={rightly} of="called right" sub={judged > 0 ? `of ${judged}` : undefined} />
    </span>
  );
}

function Stat({ n, of, sub }: { n: number; of: string; sub?: string }) {
  return (
    <span className="block">
      <span className="tnum block text-lg leading-none text-ink">{n}</span>
      <span className="label mt-1 block leading-tight">{of}</span>
      {sub ? <span className="tnum block text-[0.6875rem] text-muted">{sub}</span> : null}
    </span>
  );
}
