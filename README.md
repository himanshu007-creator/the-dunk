# THE DUNK — a biscuit, a cup of tea, and all twelve Inngest primitives

**One biscuit. Twelve primitives. No second chances.**

[![Live demo](https://img.shields.io/badge/live-the--dunk.vercel.app-8a5a18?style=flat-square)](https://the-dunk.vercel.app)
[![Inngest primitives 12 of 12](https://img.shields.io/badge/Inngest%20primitives-12%2F12-2ea043?style=flat-square)](#the-twelve-primitives)
[![29 tests passing](https://img.shields.io/badge/tests-29%20passing-2ea043?style=flat-square)](#verify-it-yourself)
[![Built for 12 Days of Workflows](https://img.shields.io/badge/12%20Days%20of%20Workflows-Inngest-000000?style=flat-square)](https://www.inngest.com/12-days-of-workflows)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-444?style=flat-square)](#licence)

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js%2016-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![Inngest](https://img.shields.io/badge/Inngest-6366F1?style=flat-square)
![Postgres](https://img.shields.io/badge/Neon%20Postgres-336791?style=flat-square&logo=postgresql&logoColor=white)
![GSAP](https://img.shields.io/badge/GSAP-88CE02?style=flat-square&logo=greensock&logoColor=black)

### [Dunk one &rarr;](https://the-dunk.vercel.app/play) &middot; [Judge a stranger's &rarr;](https://the-dunk.vercel.app/witness) &middot; [The physics &rarr;](https://the-dunk.vercel.app/physics)

A durable workflow that puts a biscuit in a cup of tea and tells you whether it
survived. Built for Inngest's [12 Days of [weird] Workflows](https://www.inngest.com/12-days-of-workflows),
which asked for one simple thing done the most complicated way that still works.

**The simple thing:** dunking a biscuit. Billions of times a day.
**The complicated way:** twelve Inngest primitives, a twelve-member assay panel,
a deliberately unreliable porosimeter, a throttled kettle and a stranger in
another country — to rule on one Digestive.

---

## Why it had to be a biscuit

Because a biscuit that breaks off into the tea is **irrecoverable**. No retry
helps, no compensating transaction, no rollback. The tea does not give it back.
Day 2 asks for a non-retriable error, and there has never been an honester one:

```ts
throw new NonRetriableError(
  "The biscuit has structurally failed and is now at the bottom of the tea. " +
  "This cannot be retried."
);
```

When that fires the run **fails**, and it is supposed to. A completed run means
the biscuit lived.

## Research notes

**1.** Len Fisher won the **1999 Ig Nobel Prize in Physics** for applying the
**Washburn equation** for capillary flow in porous media to biscuit dunking,
published in *Nature* as ["Physics takes the biscuit"](https://www.nature.com/articles/17203) — he prescribed gripping the edge
and entering at a shallow angle, so the lower face wets and the upper stays dry.

**2.** No source establishes an optimal dunk time in seconds; the figures widely
attributed to Fisher do not survive checking, so every duration here is
**computed from the equations and shown**, never quoted.

**3.** Pore diameters and wet flexural strengths are **plausible estimates, not
laboratory measurements**, and the site says so wherever a number appears — the
machine is allowed to be absurd, it is not allowed to be wrong.

### The two equations

```
Washburn      L(t) = sqrt( γ · D · cos θ · t / 4η )
Failure       S_crit = sqrt( σ_wet · h / 3ρg )
```

The second is a cantilever, not a wetness threshold: the soaked part hangs off
the wet/dry boundary and snaps when its own weight outruns what the soaked
section carries. **Width cancels out** — a wider biscuit is no safer. Thickness
is the only geometry that saves you, which is why a Rich Tea is a death sentence
and a Bourbon is not. Hotter tea is *more* dangerous, because viscosity sits in
the denominator and falls by two thirds between 20 °C and 100 °C.

Survivable immersion at 80 °C, Fisher's grip against a flat plunge:

| Biscuit | Thickness | Fisher | Plunge |
|---|---|---|---|
| Chocolate Digestive | 9.5 mm | 24.80 s | 7.18 s |
| Bourbon | 11 mm | 14.22 s | 4.76 s |
| Digestive | 8 mm | 5.19 s | 0.84 s |
| **Marie** | 4.5 mm | 1.82 s | **cannot be plunged** |

That last row is a result, not a joke: at 22 mm a Marie has exceeded its
structural budget **before any tea has wicked at all**. [Full table and
derivation &rarr;](https://the-dunk.vercel.app/physics)

---

## The twelve primitives

| Day | Primitive | Where | What it is doing |
|---|---|---|---|
| 1 | `step.run` | [`dunk.ts`](src/inngest/functions/dunk.ts) | Every stage durable and memoised. The Apparatus does not re-dunk; it cannot. |
| 2 | `NonRetriableError`, `RetryAfterError` | [`dunk.ts`](src/inngest/functions/dunk.ts), [`the-kettle.ts`](src/inngest/functions/the-kettle.ts) | The biscuit is in the tea. Also: tea above 100 °C is steam, and you have invented something new. |
| 3 | `step.invoke` + `retries: 10` | [`capillary-service.ts`](src/inngest/functions/capillary-service.ts) | Measuring a crumb's pore structure genuinely fails. Two times in five, on purpose. |
| 4 | `step.waitForEvent` | [`dunk.ts`](src/inngest/functions/dunk.ts) | The panel and **the Witness**, waited on together — structural integrity is an empirical claim, so a stranger must observe it. |
| 5 | `step.sleepUntil` + `cancelOn` | [`dunk.ts`](src/inngest/functions/dunk.ts) | The immersion itself, and two ways to call it off: you lost your nerve, or the tea went cold. |
| 6 | `concurrency` keys | [`flow-control.ts`](src/inngest/flow-control.ts) | One biscuit per customer — and one shared account-wide bench, below. |
| 7 | `throttle` | [`the-kettle.ts`](src/inngest/functions/the-kettle.ts) | A kettle boils only so fast, and it is a real limit, not a themed one. |
| 8 | `debounce` | [`risk-preview.ts`](src/inngest/functions/risk-preview.ts) | Stop fiddling with the angle. |
| 9 | Fan-out | [`assay-panel.ts`](src/inngest/functions/assay-panel.ts) | Twelve properties, twelve independent runs, none of which can answer alone. |
| 10 | `priority` | [`dunk.ts`](src/inngest/functions/dunk.ts) | The tea is going cold. This is now urgent. |
| 11 | `batchEvents` | [`crumb-ledger.ts`](src/inngest/functions/crumb-ledger.ts) | **Twelve measurements, three writes.** |
| 12 | `group.experiment` + deferred scoring | [`dunk.ts`](src/inngest/functions/dunk.ts) | Fisher's grip against the reckless plunge, scored by a human later. |

## Day 6 broke it in production, which is the best thing that happened

Twelve panellists measuring aroma took all five free-plan slots and the dunker's
own verdict queued behind them. Inngest said so plainly: *Runs delayed because
your concurrency limit was reached.*

The fix is [`flow-control.ts`](src/inngest/flow-control.ts) — **one shared
account-scoped key, a different limit per function**, so bulk work physically
cannot starve the person waiting on a page:

```ts
export const SEATS = {
  dunk: 4,      // somebody is watching this one
  registrar: 3, // a stranger is waiting on the response
  panel: 2,     // caused the bug; it yields first
  preview: 1,   // yields to everything
};
```

Every seat is **below** the plan ceiling of 5, and a test asserts it stays that
way. Mutating any limit upward fails the suite.

## Day 12 is measuring something real

Both doctrines get the same biscuit, same tea, same duration you chose — only
the grip differs. On a Digestive at 82 °C for 3.0 s: **Fisher** soaks 26.0 mm
against a 31.4 mm limit and survives; **Plunge** soaks 40.0 mm and is lost.

The score is not computed. It is **a stranger's verdict, arriving long after the
variant was chosen**, written back against the original run:

```ts
await inngest.score.experiment({
  name: "survived",
  value: verdict === "survived",
  experiment: experimentRef,
});
```

If nobody comes within two minutes, **Biscuit-Connoisseur-Bot** rules instead.
It sees only what a human judge sees — biscuit, heat, depth, duration — and
never the physics, so it can be wrong in public like anyone else. Swept over
92,000 dunks it agrees with the physics **82.5%** of the time and calls "held"
on 41.4% against a true 42.3%, so it is calibrated rather than merely accurate.
The landing page counts its record **separately** from the strangers'.

---

## Architecture

```
  Browser ──────────► Vercel (Next.js)         reads the ledger, sends events
                          │
                          ├── events ────────► Inngest
                          │                       │  orchestrates, retries,
                          │                       │  sleeps, batches, cancels
                          │                       ▼
                          │                 Render (Hono)   ◄── the only worker
                          │                       │              Inngest calls
                          └── SQL ───────────► Neon Postgres ◄───┘
```

The front end **never calls the worker**. It sends events and reads Postgres;
Inngest is the only thing that talks to Render — chosen over Vercel because
Render has no per-request timeout, so a long dunk is not racing a function
ceiling. The price is cold starts, which [`server/keep-alive.ts`](server/keep-alive.ts)
prevents and a [cron workflow](.github/workflows/keep-alive.yml) cures.

## Running it

```bash
pnpm install
cp .env.example .env.local        # then fill it in
pnpm db:push                      # create the ledger

pnpm dev:api                      # the Apparatus, :3200
pnpm inngest                      # Inngest Dev Server, :8288
pnpm dev                          # the web front end, :3100
```

```bash
pnpm fire-dunk digestive 82 3 8   # dunk something without a browser
```

## Verify it yourself

```bash
pnpm test                         # 29 assertions: the physics and the bot
pnpm typecheck
pnpm twelve-check --dev-server    # 19/19 checks passed; 12/12 days covered
```

`CONFIG` checks read back what Inngest **actually synced** — the engine
confirming it holds the retries, the cancellation triggers, the shared
concurrency key, the throttle, the debounce, the priority expression and the
batch window. `SOURCE` checks prove presence only; a run trace proves execution.

## Deploying

**Worker (Render)** — New → Blueprint → this repo; [`render.yaml`](render.yaml)
does the rest. Set `DATABASE_URL`, `INNGEST_SIGNING_KEY`, `INNGEST_EVENT_KEY`,
then point Inngest at `https://<service>.onrender.com/api/inngest`.

**Web (Vercel)** — import the repo, set `DATABASE_URL` and `INNGEST_EVENT_KEY`.
Disable **Deployment Protection** on production or Inngest's sync fails
silently; bypass-for-automation is a Pro feature.

## Licence

MIT. Dunk responsibly.
