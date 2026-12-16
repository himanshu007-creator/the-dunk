import {
  DEPTH_MAX_MM,
  DEPTH_MIN_MM,
  POUR_MAX_C,
  POUR_MIN_C,
} from "@/lib/washburn";

/**
 * Numbers that say what they mean.
 *
 * Every figure on this site is real and most of them are meaningless on
 * their own. "12.4 µm" tells a reader nothing; "wide pores, for a biscuit"
 * tells them the thing the number was for. So each value gets its position
 * in the range it belongs to, a plain clause, and the exact figure, in that
 * order of prominence.
 *
 * The graphic is always aria-hidden and the figure beside it is always real
 * text. That is the text equivalent, already in the DOM: no aria-label to
 * drift out of step, and nothing announced twice. Not <meter>, whose
 * restyling is documented to break how screen readers interpret it and
 * whose zone pseudo-elements do not match across engines.
 */

function pos(value: number, min: number, max: number): number {
  if (!(max > min)) return 0;
  return Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
}

/** Where a value sits in its own range. Says nothing about the outcome. */
function Scale({ at }: { at: number }) {
  return (
    <div aria-hidden="true" className="relative mt-1.5 h-1.5">
      <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line" />
      {/* The mark carries meaning, so it needs 3:1 non-text contrast.
          --color-line is 1.37:1 and decorative only; --color-edge is the
          one rated for a control. */}
      <div
        className="absolute top-0 h-1.5 w-0.5 -translate-x-1/2 bg-edge"
        style={{ left: `${at}%` }}
      />
    </div>
  );
}

function Readout({
  label,
  figure,
  sense,
  at,
}: {
  label: string;
  figure: string;
  sense: string;
  at: number;
}) {
  return (
    <div>
      <p className="label">{label}</p>
      <p className="mt-0.5 text-sm text-ink">
        {sense} <span className="tnum text-muted">{figure}</span>
      </p>
      <Scale at={at} />
    </div>
  );
}

const band = (at: number, low: string, mid: string, high: string) =>
  at < 33 ? low : at < 67 ? mid : high;

/**
 * The three a reviewer actually decides on, for the bench.
 *
 * Deliberately only the inputs. assessDunk already computes `integrity`,
 * the fraction of the biscuit's structural budget spent, which is exactly
 * the number a gauge wants and exactly the answer the bench is not allowed
 * to see. It belongs on the result page, after the ruling.
 */
export function Gauges({
  tempC,
  depthMm,
  seconds,
}: {
  tempC: number;
  depthMm: number;
  seconds: number;
}) {
  const t = pos(tempC, POUR_MIN_C, POUR_MAX_C);
  const d = pos(depthMm, DEPTH_MIN_MM, DEPTH_MAX_MM);
  // No natural ceiling on a hold, so five seconds is the frame. Anything
  // longer pins the mark and the figure still reads true.
  const s = pos(seconds, 0, 5);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <Readout
        label="The tea"
        sense={band(t, "Gone cool", "Drinkable", "Just poured")}
        figure={`${tempC.toFixed(0)} °C`}
        at={t}
      />
      <Readout
        label="Lowered to"
        sense={band(d, "A dip", "Half in", "Most of it")}
        figure={`${depthMm.toFixed(0)} mm`}
        at={d}
      />
      <Readout
        label="Held for"
        sense={band(s, "A flash", "A moment", "A long hold")}
        figure={`${seconds.toFixed(1)} s`}
        at={s}
      />
    </div>
  );
}

/**
 * A value against the limit it had to stay under, for the result page.
 *
 * Stephen Few's bullet graph, in its smallest honest form: one featured
 * measure at a third of the band height, one perpendicular comparative mark
 * at the threshold, and two qualitative ranges drawn as intensities of a
 * single hue rather than two colours, so it survives colour blindness. His
 * specification covers this exact case -- a value that is better when low,
 * measured against a limit it should stay below.
 */
export function Limit({
  value,
  limit,
  unit = "mm",
}: {
  value: number;
  limit: number;
  unit?: string;
}) {
  if (!(limit > 0)) return null;
  const max = Math.max(value, limit) * 1.25;
  const over = value >= limit;
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  const by = Math.round(Math.abs(value / limit - 1) * 100);

  return (
    <div className="mt-2">
      <div aria-hidden="true" className="relative h-4 bg-sunk">
        {/* The poor range: past the limit. A darker intensity of the same
            hue, never a second colour. */}
        <div
          className="absolute inset-y-0 right-0"
          style={{
            left: pct(limit),
            background: "color-mix(in srgb, var(--color-edge) 35%, var(--color-sunk))",
          }}
        />
        <div
          className={`absolute top-1/3 h-1/3 ${over ? "bg-lost" : "bg-survived"}`}
          style={{ width: pct(value) }}
        />
        <div className="absolute inset-y-0 w-px bg-edge" style={{ left: pct(limit) }} />
      </div>
      {/* Status is never colour alone, and the reader should not have to do
          the subtraction themselves. */}
      <p className="mt-1.5 text-xs text-muted">
        <span className={over ? "text-lost" : "text-survived"}>
          {over ? "Over the limit" : "Inside the limit"}
        </span>{" "}
        <span className="tnum">
          {value.toFixed(1)} {unit} soaked against {limit.toFixed(1)} {unit}
        </span>
        , {by}% {over ? "over" : "under"}.
      </p>
    </div>
  );
}
