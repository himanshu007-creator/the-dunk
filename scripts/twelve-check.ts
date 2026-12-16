/**
 * Proves the entry satisfies rule 1 of the build-a-thon: "uses all twelve
 * primitives". Run it before submitting, and whenever the README's mapping
 * table is edited, so the claim cannot rot.
 *
 *   pnpm twelve-check                      (source checks only)
 *   pnpm twelve-check --dev-server         (also verify the synced config)
 *
 * Two kinds of check, labelled honestly:
 *   CONFIG  - read back from what Inngest actually synced. Authoritative.
 *   SOURCE  - the primitive appears in our source. Proves presence, not reach;
 *             a real run trace is what proves it executes, and the "break it"
 *             panel is what proves it behaves.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const FN_DIR = join(import.meta.dirname, "..", "src", "inngest", "functions");
const DEV_SERVER = process.env.INNGEST_DEV_SERVER ?? "http://localhost:8288";
const checkConfig = process.argv.includes("--dev-server");

const source = readdirSync(FN_DIR)
  .filter((f) => f.endsWith(".ts"))
  .map((f) => readFileSync(join(FN_DIR, f), "utf8"))
  .join("\n");

type Check = { day: number; primitive: string; kind: "CONFIG" | "SOURCE"; pass: boolean; detail: string };
const results: Check[] = [];

const src = (day: number, primitive: string, needles: string[], detail: string) =>
  results.push({
    day, primitive, kind: "SOURCE",
    pass: needles.every((n) => source.includes(n)),
    detail,
  });

src(1, "step.run", ["step.run("], "durable, memoised stages");
src(2, "NonRetriableError / RetryAfterError", ["new NonRetriableError(", "new RetryAfterError("], "the biscuit is in the tea; the kettle has not reboiled");
src(3, "step.invoke", ["step.invoke(", "retries: 10"], "the Capillary Saturation Service");
src(4, "step.waitForEvent", ["step.waitForEvent("], "the panel, then the Witness");
src(5, "step.sleepUntil + cancelOn", ["step.sleepUntil(", "cancelOn:"], "the immersion, and two ways to call it off");
src(6, "concurrency keys", ["concurrency: ["], "one biscuit per customer");
src(7, "throttle", ["throttle: {"], "a kettle boils only so fast");
src(8, "debounce", ["debounce: {"], "stop fiddling with the angle");
src(9, "fan-out", ["step.sendEvent(", "ASSAY_PROPERTIES.map("], "twelve properties, twelve runs");
src(10, "priority", ["priority: {"], "the tea is going cold");
src(11, "batchEvents", ["batchEvents: {"], "twelve writes become three");
src(12, "group.experiment + scoring", ["group.experiment(", "experiment.weighted(", "inngest.score.experiment("], "a steady hand against a slip, scored by a stranger");

async function verifySyncedConfig() {
  const res = await fetch(`${DEV_SERVER}/v0/gql`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query: "{ functions { slug config } }" }),
  });
  if (!res.ok) throw new Error(`Dev Server returned ${res.status}`);

  const body = (await res.json()) as { data?: { functions?: { slug: string; config: string }[] } };
  const fns = (body.data?.functions ?? []).map((f) => ({ slug: f.slug, cfg: JSON.parse(f.config) }));
  if (fns.length === 0) throw new Error("Dev Server knows of no functions. Is `next dev` running and synced?");

  const find = (slug: string) => fns.find((f) => f.slug.endsWith(slug))?.cfg ?? {};
  const cfg = (day: number, primitive: string, slug: string, key: string, detail: string) => {
    const value = find(slug)[key];
    results.push({
      day, primitive, kind: "CONFIG",
      pass: value !== undefined && value !== null && (!Array.isArray(value) || value.length > 0),
      detail: `${detail} -> ${JSON.stringify(value) ?? "absent"}`,
    });
  };

  cfg(5, "cancelOn", "the-dunk", "cancel", "cancellation triggers synced");
  cfg(6, "concurrency", "the-dunk", "concurrency", "concurrency constraints synced");
  cfg(7, "throttle", "the-kettle", "throttle", "throttle synced");
  cfg(8, "debounce", "structural-risk-preview", "debounce", "debounce synced");
  cfg(10, "priority", "the-dunk", "priority", "priority expression synced");
  cfg(11, "batchEvents", "crumb-ledger", "batchEvents", "batch window synced");

  // Synced shape is `steps[0].retries` as a bare number, not `{ attempts }`.
  const retries = find("capillary-saturation-service").steps?.[0]?.retries;
  results.push({
    day: 3, primitive: "retries: 10", kind: "CONFIG",
    pass: retries === 10,
    detail: `Capillary Service retry attempts -> ${retries}`,
  });
}

async function main() {
if (checkConfig) {
  try {
    await verifySyncedConfig();
  } catch (err) {
    console.error(`\n  Could not verify synced config: ${(err as Error).message}\n`);
    process.exitCode = 1;
  }
}

const pad = (s: string, n: number) => s.padEnd(n);
console.log("\n  THE DUNK — twelve primitive attestation\n");
for (const r of results.sort((a, b) => a.day - b.day || a.kind.localeCompare(b.kind))) {
  console.log(
    `  ${r.pass ? "PASS" : "FAIL"}  Day ${pad(String(r.day), 2)} ${pad(r.kind, 7)} ${pad(r.primitive, 36)} ${r.detail}`
  );
}

const failed = results.filter((r) => !r.pass);
const days = new Set(results.filter((r) => r.pass).map((r) => r.day));
console.log(
  `\n  ${results.length - failed.length}/${results.length} checks passed; ${days.size}/12 days covered.` +
  (checkConfig ? "" : "  (run with --dev-server to verify the synced config too)") + "\n"
);

if (failed.length > 0 || days.size < 12) {
  console.error("  Rule 1 is not satisfied. Do not submit.\n");
  process.exit(1);
}
}

main();
