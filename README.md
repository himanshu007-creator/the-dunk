# THE DUNK

**One biscuit. Twelve primitives. No second chances.**

A gloriously overengineered durable workflow that puts a biscuit in a cup of
tea and then tells you whether it survived.

Built for Inngest's [12 Days of Workflows](https://www.inngest.com/12-days-of-workflows)
build-a-thon, which asked for one simple thing done the most complicated way
that still works.

---

## The simple thing

Dunking a biscuit in tea. Billions of times a day across India, the UK, Ireland
and Australia, and a cookie in milk everywhere else.

## The complicated way

Twelve Inngest primitives, a twelve-member assay panel, a deliberately
unreliable porosimeter, a throttled kettle, a stranger in another country, and
roughly four minutes — to decide the fate of one Digestive.

## Why it had to be a biscuit

Because a biscuit that breaks off into the tea is **irrecoverable**. There is no
retry that helps, no compensating transaction, no rollback. The tea does not
give it back. Day 2 of the build-a-thon asks for a non-retriable error, and
there has never been a more honest one:

```ts
throw new NonRetriableError(
  "The biscuit has structurally failed and is now at the bottom of the tea. " +
  "This cannot be retried."
);
```

When that fires, the run **fails**, and it is supposed to. A completed run means
the biscuit lived.

---

## The physics is real

The absurd over-specification at the heart of this is not invented. **Len
Fisher**, a physicist at the University of Bristol, won the **1999 Ig Nobel
Prize in Physics** for calculating the optimal way to dunk a biscuit, published
in *Nature* as "Physics takes the biscuit". He applied the **Washburn equation**
for capillary flow in porous media, and prescribed a technique: grip the edge,
enter at a shallow angle, wet the lower face and keep the upper face dry. The
press renamed it "the Fisher equation".

So [`src/lib/washburn.ts`](src/lib/washburn.ts) computes the dunk, and the
duration `step.sleepUntil` waits for is **derived, not decorative**:

```
Washburn      L(t) = sqrt( γ · D · cos θ · t / 4η )
Failure       S_crit = sqrt( σ_wet · h / 3ρg )
```

The second is a cantilever, not a wetness threshold. The soaked part of the
biscuit hangs off the wet/dry boundary; it snaps when its own weight outruns
what the soaked section can carry. Note that width cancels — **a wider biscuit
is no safer**. Thickness is the only property that saves you, which is why a
Rich Tea is a death sentence and a Bourbon is not.

Honest about the evidence: Fisher's work is usually dated 1998 by press
conference and 1999 by paper. **No specific optimal dunk time in seconds is
established by the sources**, so this repo derives its own and shows the working
rather than quoting a figure. The widely repeated "ten times more flavour" claim
is secondary-source folklore and is treated as such.

### What the model predicts

At 80 °C, in seconds of survivable immersion:

| Biscuit | Thickness | Fisher | Plunge |
|---|---|---|---|
| Chocolate Digestive | 9.5 mm | 24.80 | 7.18 |
| Oreo (in milk) | 9 mm | 16.21 | 4.42 |
| Bourbon | 11 mm | 14.22 | 4.76 |
| Hobnob | 9 mm | 5.56 | 1.83 |
| Digestive | 8 mm | 5.19 | 0.84 |
| Parle-G | 5.5 mm | 4.63 | 0.23 |
| Rich Tea | 5 mm | 3.00 | 0.02 |
| **Marie** | 4.5 mm | 1.82 | **cannot be plunged** |

That last row is a result, not a joke. At 22 mm immersion a Marie has already
exceeded its structural budget **before any tea has wicked at all**. There is no
safe duration. There is only the loss.

---

## The twelve primitives

| Day | Primitive | Where | What it is doing |
|---|---|---|---|
| 1 | `step.run` | [`dunk.ts`](src/inngest/functions/dunk.ts) | Every stage durable and memoised. The Apparatus does not re-dunk; it cannot. |
| 2 | `NonRetriableError`, `RetryAfterError` | [`dunk.ts`](src/inngest/functions/dunk.ts), [`the-kettle.ts`](src/inngest/functions/the-kettle.ts) | The biscuit is in the tea. Also: tea above 100 °C is steam, and you have invented something new. |
| 3 | `step.invoke` + `retries: 10` | [`capillary-service.ts`](src/inngest/functions/capillary-service.ts) | Measuring a crumb's pore structure genuinely fails. Two times in five, on purpose. |
| 4 | `step.waitForEvent` | [`dunk.ts`](src/inngest/functions/dunk.ts) | The panel, then **the Witness** — structural integrity is an empirical claim, so a stranger must observe it. |
| 5 | `step.sleepUntil` + `cancelOn` | [`dunk.ts`](src/inngest/functions/dunk.ts) | The immersion itself, and two ways to call it off: you lost your nerve, or the tea went cold. |
| 6 | `concurrency` keys | [`dunk.ts`](src/inngest/functions/dunk.ts) | One biscuit per customer. One cup. One mouth. |
| 7 | `throttle` | [`the-kettle.ts`](src/inngest/functions/the-kettle.ts) | A kettle boils only so fast — and it is a real limit, not a themed one. |
| 8 | `debounce` | [`risk-preview.ts`](src/inngest/functions/risk-preview.ts) | Stop fiddling with the angle. |
| 9 | Fan-out | [`assay-panel.ts`](src/inngest/functions/assay-panel.ts) | Twelve properties, twelve independent runs, none of which can answer the question alone. |
| 10 | `priority` | [`dunk.ts`](src/inngest/functions/dunk.ts) | The tea is going cold. This is now urgent. |
| 11 | `batchEvents` | [`crumb-ledger.ts`](src/inngest/functions/crumb-ledger.ts) | **Twelve measurements, three writes.** |
| 12 | `group.experiment` + deferred scoring | [`dunk.ts`](src/inngest/functions/dunk.ts) | Fisher's grip against the reckless plunge, scored by a human hours later. |

Verify the claim rather than trusting it:

```bash
pnpm twelve-check --dev-server
#   19/19 checks passed; 12/12 days covered.
```

`CONFIG` checks read back what Inngest **actually synced**. `SOURCE` checks prove
presence only; a run trace is what proves execution.

### Day 12 is measuring something real

Most entries fake or skip Agent Evals. This one runs an experiment with a
genuine effect and a genuine metric.

Both doctrines get the **same biscuit, same tea, same duration you chose**. Only
the grip differs. On a Digestive at 82 °C held under for 3.0 seconds:

- **Fisher** — 26.0 mm soaked against a 31.4 mm limit → **survives**
- **Plunge** — 40.0 mm soaked against the same limit → **lost**

The score is not computed. It is **a stranger's verdict, arriving hours after
the variant was chosen**, written back against the original run:

```ts
await inngest.score.experiment({
  name: "survived",
  value: verdict === "survived",
  experiment: experimentRef,
});
```

The run parks on `waitForEvent` for up to 48 hours waiting for that human. If
nobody ever looks, the biscuit is recorded as **unobserved, in superposition**.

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

The web front end **never calls the Render service**. It sends events and reads
Postgres; Inngest is the only thing that talks to the worker.

The worker lives on Render rather than Vercel for one real reason: Render web
services have **no per-request timeout**, so a long dunk is not racing a 300
second function ceiling. The price of that is cold starts.

### Keeping it awake

Render spins a free service down after 15 minutes idle, and waking takes about a
minute. That matters because Inngest calls back **once per step**, so a sleeping
Apparatus stretches a four minute dunk considerably, and a visitor arriving cold
waits on a machine that is still booting.

Two mechanisms, which fail in opposite directions:

1. [`server/keep-alive.ts`](server/keep-alive.ts) pings its own **public** URL
   every 10 minutes. It must be the public URL: Render decides what counts as
   traffic at its proxy, and a request to `127.0.0.1` never reaches it. This
   **prevents** sleep.
2. [`.github/workflows/keep-alive.yml`](.github/workflows/keep-alive.yml) pings
   on a cron. This **cures** sleep, which the first cannot — a sleeping process
   pings nothing.

Free tier allows 750 instance-hours a month against roughly 730 hours in a
month, so one always-on free service fits inside the allowance. Two caveats
worth knowing rather than discovering: GitHub delays scheduled workflows under
load, and disables them after 60 days without repo activity.

---

## Running it

```bash
pnpm install
cp .env.example .env.local        # then fill it in
pnpm db:push                      # create the ledger

pnpm dev:api                      # the Apparatus, :3001
pnpm inngest                      # Inngest Dev Server, :8288
pnpm dev                          # the web front end, :3000
```

Dunk something:

```bash
curl -X POST http://localhost:8288/e/dev_key \
  -H 'content-type: application/json' \
  -d '{"name":"dunk/requested","data":{
        "dunkId":"d1","dunkerId":"you","biscuitId":"digestive",
        "teaTempC":82,"requestedSeconds":3}}'
```

Then watch it at `localhost:8288`, and witness it to finish the run.

### Verification

```bash
pnpm test           # the physics: 15 assertions
pnpm typecheck
pnpm twelve-check --dev-server
```

The physics gets real tests because it is the premise. The machine is allowed to
be absurd. It is not allowed to be wrong.

## Deploying

**Worker (Render)** — New → Blueprint → this repo. [`render.yaml`](render.yaml)
does the rest. Set `DATABASE_URL`, `INNGEST_SIGNING_KEY`, `INNGEST_EVENT_KEY`,
and optionally `GROQ_API_KEY`. Then point Inngest at
`https://<your-service>.onrender.com/api/inngest`.

**Web (Vercel)** — import the repo. Set `DATABASE_URL` and `INNGEST_EVENT_KEY`.
Disable **Deployment Protection** on production, or Inngest's sync fails
silently; bypass-for-automation is a Pro feature.

**Keep-alive** — `gh variable set APPARATUS_URL --body https://<your-service>.onrender.com`

---

## Licence

MIT. Dunk responsibly.
