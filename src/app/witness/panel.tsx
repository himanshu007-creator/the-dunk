import { Disclosure } from "@/components/disclosure";
import type { Finding } from "@/db/queries";
import { ASSAY_PROPERTIES } from "@/inngest/events";

/**
 * Twelve findings as one instrument readout.
 *
 * They used to render as twelve prose rows and filled more than a screen —
 * every number buried mid-sentence, nothing scannable, and the verdict
 * buttons pushed below the fold. A reviewer comparing a soak rate against a
 * flexural reserve was reading two paragraphs to find two numbers.
 *
 * So: the numbers in a fixed grid, in tabular figures, and the panel's prose
 * behind ONE disclosure rather than twelve. Nothing is removed except the
 * finding that gave the answer away, which the query drops before it reaches
 * here.
 */

/** How each panellist's number should read. Keyed by assay property. */
const READOUT: Record<string, { label: string; unit: string; digits: number }> = {
  porosity: { label: "Pore diameter", unit: "µm", digits: 2 },
  "glaze-integrity": { label: "Seal present", unit: "", digits: 0 },
  "thermal-shock": { label: "Tea", unit: "°C", digits: 0 },
  "crumb-cohesion": { label: "Soaked strength", unit: "kPa", digits: 1 },
  "tea-viscosity": { label: "Wicking temp", unit: "°C", digits: 0 },
  "grip-angle": { label: "Aimed depth", unit: "mm", digits: 1 },
  "coating-seal": { label: "Pore factor", unit: "×", digits: 2 },
  "flexural-reserve": { label: "Overhang limit", unit: "mm", digits: 1 },
  "aroma-release": { label: "Flavour claim", unit: "×", digits: 0 },
  "dimensional-tolerance": { label: "Thickness", unit: "mm", digits: 1 },
  "operator-steadiness": { label: "Operator", unit: "%", digits: 0 },
  "moisture-ingress": { label: "Survivable", unit: "s", digits: 2 },
};

export function Panel({
  findings,
  ledgerWrites,
}: {
  findings: Finding[];
  ledgerWrites: number;
}) {
  // Always the same order, whatever order the panellists reported in. Twelve
  // parallel runs finish in whatever order they finish, and a readout whose
  // rows move between cards is one a reviewer cannot compare against the
  // last one they saw.
  const ordered = [...findings].sort(
    (a, b) =>
      ASSAY_PROPERTIES.indexOf(a.property as (typeof ASSAY_PROPERTIES)[number]) -
      ASSAY_PROPERTIES.indexOf(b.property as (typeof ASSAY_PROPERTIES)[number])
  );

  if (findings.length === 0) {
    return (
      <p className="mt-5 border border-line p-4 text-sm text-muted">
        The panel has not reported yet.
      </p>
    );
  }

  return (
    <section className="mt-5 border border-line" aria-label="Panel findings">
      {/* "11 of 12" on its own reads like something failed. One finding is
          deliberately held back from reviewers because it states the answer;
          saying so is more interesting than hiding it. */}
      <p className="label border-b border-line px-4 py-2.5">
        Panel findings — {findings.length} shown, committed in {ledgerWrites}{" "}
        write{ledgerWrites === 1 ? "" : "s"}
        <span className="ml-2 normal-case tracking-normal text-muted/70">
          · one is withheld from reviewers
        </span>
      </p>

      {/* Dense on a phone, denser on a desktop. Values are the thing being
          compared, so they get the weight and the tabular figures. */}
      <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-4">
        {ordered.map((f) => {
          const r = READOUT[f.property] ?? { label: f.property, unit: "", digits: 2 };
          const binary = f.property === "glaze-integrity";
          return (
            <div key={f.id} className="bg-void px-3 py-2.5">
              <dt className="truncate text-[0.68rem] uppercase tracking-wider text-muted">
                {r.label}
              </dt>
              <dd className="mt-0.5 font-mono text-base tabular-nums text-tea">
                {binary ? (f.value ? "yes" : "no") : f.value.toFixed(r.digits)}
                {r.unit && !binary ? (
                  <span className="ml-1 text-xs text-muted">{r.unit}</span>
                ) : null}
              </dd>
            </div>
          );
        })}
      </dl>

      <Disclosure
        className="border-0 border-t border-line"
        summary="The panel's notes"
        hint="What each panellist actually wrote, in their own words."
      >
        <ul className="space-y-2.5 text-xs leading-relaxed">
          {ordered.map((f) => (
            <li key={f.id} className="flex gap-3">
              <span className="w-28 shrink-0 text-muted">
                {READOUT[f.property]?.label ?? f.property}
              </span>
              <span className="text-muted">{f.finding}</span>
            </li>
          ))}
        </ul>
      </Disclosure>
    </section>
  );
}
