import { PLAN_CEILING, SEATS } from "@/inngest/flow-control";

/**
 * The bench, drawn.
 *
 * This is the one piece of engineering on the site that visibly changed what
 * a visitor experienced, so it is the one that is shown without being asked
 * for. It sits above the run, always open, outside any disclosure.
 *
 * Server component. The numbers are imported from the same constant the
 * functions declare, so this diagram cannot describe a budget the Apparatus
 * is not actually running.
 */

/** Read in order, this is the argument. */
const SEATING: { name: string; seats: number; why: string }[] = [
  { name: "The Dunk", seats: SEATS.dunk, why: "you are watching this one" },
  { name: "The Capillary Service", seats: SEATS.capillary, why: "the dunk is blocked on it" },
  { name: "The Registrar", seats: SEATS.registrar, why: "a stranger is waiting on their swipe" },
  { name: "The Kettle", seats: SEATS.kettle, why: "nobody waits on an adjective" },
  { name: "The Crumb Ledger", seats: SEATS.ledger, why: "batching means unhurried" },
  { name: "The Assay Panel", seats: SEATS.panel, why: "twelve at once, and bulk yields" },
  { name: "Risk Preview", seats: SEATS.preview, why: "nothing reads the result" },
  { name: "The Coroner", seats: SEATS.coroner, why: "the run it writes up is already over" },
];

const OURS = Math.max(...SEATING.map((r) => r.seats));

function Pips({ seats }: { seats: number }) {
  return (
    <span className="flex gap-[3px]" aria-hidden="true">
      {Array.from({ length: PLAN_CEILING }, (_, i) => (
        <span
          key={i}
          className={`h-2.5 w-2.5 rounded-[1px] border ${
            i < seats ? "border-tea bg-tea" : "border-edge"
          }`}
        />
      ))}
    </span>
  );
}

export function Budget() {
  return (
    <section className="border border-line p-5" aria-labelledby="budget-heading">
      <p className="label" id="budget-heading">
        The bench &middot; {OURS} of {PLAN_CEILING} seats
      </p>

      <p className="mt-3 max-w-prose text-sm text-muted">
        Inngest&apos;s free plan runs {PLAN_CEILING} steps at once across the
        whole account. All {SEATING.length} functions draw from one shared
        pool, and each is allowed a different share of it. Nothing here ever
        takes the{" "}
        {PLAN_CEILING}
        <sup>th</sup> seat, so the ceiling is unreachable by construction
        rather than by good behaviour.
      </p>

      <ul className="mt-5 space-y-2">
        {SEATING.map((row) => (
          <li key={row.name} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <Pips seats={row.seats} />
            <span className="text-ink">{row.name}</span>
            <span className="tabular-nums text-xs text-muted">
              {row.seats} seat{row.seats === 1 ? "" : "s"}
            </span>
            <span className="w-full text-xs text-muted sm:ml-auto sm:w-auto sm:text-right">
              {row.why}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-5 max-w-prose border-t border-line pt-4 text-sm text-muted">
        The count is shared; the ceiling is not. Past{" "}
        <span className="text-ink">{SEATS.panel} busy seats</span> the panel,
        the ledger and the preview stop starting work on their own, while the
        dunk and the ruling carry on to {SEATS.dunk}. They never speak to each
        other. They read the same number and disagree about when it is too
        high, which is the entire mechanism.
      </p>

      <p className="mt-3 max-w-prose text-sm text-muted">
        This is not decoration. Before it, twelve panellists measuring a
        biscuit&apos;s aroma could leave your own verdict seventh in the queue,
        and you would sit watching a page that already had the answer.
      </p>
    </section>
  );
}
