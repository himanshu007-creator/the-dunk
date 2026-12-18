import { NonRetriableError, experiment } from "inngest";
import { and, eq, isNull } from "drizzle-orm";
import { inngest } from "../client";
import { db, dunks } from "@/db";
import { recordStage } from "@/db/queries";
import {
  ASSAY_PROPERTIES, assayRequested, dunkAborted, dunkRequested,
  dunkWitnessed, narrationRequested, teaWentCold,
} from "../events";
import { apparatusChannel, dunkChannel } from "../channels";
import { WORST_CASE, capillaryService } from "./capillary-service";
import { SEATS, bench } from "@/inngest/flow-control";
import {
  CONNOISSEUR, CONNOISSEUR_AFTER, connoisseurRemark, connoisseurVerdict,
} from "@/lib/connoisseur";
import {
  SLIP_FACTOR, assessDunk, biscuitById, clampDepthMm, safeDunkSeconds,
} from "@/lib/washburn";

/** Day 12's two variants: the hand holds your depth, or it does not. */
type Hand = "steady" | "slip";

/**
 * THE DUNK.
 *
 * One biscuit goes into one cup of tea, and twelve Inngest primitives decide
 * what happens to it. Days 1, 2, 4, 5, 6, 9, 10 and 12 live here; Days 3, 7, 8
 * and 11 live in the functions this one talks to.
 */
export const dunk = inngest.createFunction(
  {
    id: "the-dunk",
    name: "The Dunk",
    triggers: [{ event: dunkRequested }],

    // DAY 6 — concurrency. One biscuit per customer, and an Apparatus that
    // only has so many hands. Two constraints is the documented maximum.
    //
    // The first seat is the shared bench (src/inngest/flow-control.ts): one
    // account-wide pool every function draws from. The Dunk gets the most
    // seats of anyone, because this is the run a person is watching.
    concurrency: [
      bench(SEATS.dunk),
      { key: "event.data.dunkerId", limit: 1 },
    ],

    // DAY 10 — priority. Cold tea is a race against nothing: the dunk is
    // already pointless. Warm tea waits its turn; cooling tea does not.
    priority: { run: "event.data.teaTempC < 55 ? 120 : 0" },

    // DAY 5 — cancelOn. Two ways to call the whole thing off.
    cancelOn: [
      { event: dunkAborted, match: "data.dunkId" },
      { event: teaWentCold, match: "data.dunkId" },
    ],
  },
  async ({ event, step, group, runId }) => {
    const {
      dunkId, dunkerId, dunkerName, biscuitId, teaTempC, requestedSeconds,
      requestedDepthMm, cupColor, cupText, country,
    } = event.data;

    /** Where the dunker stopped the swinging hand. The aim, not the outcome. */
    const aimedMm = clampDepthMm(requestedDepthMm);

    /**
     * Tell the contraption which stage it is on. Non-durable and deliberately
     * unawaited-on-failure: a dropped frame must never cost a biscuit.
     */
    const ping = (day: number, primitive: string, stage: string, detail: string) => {
      // Persist it as well as publish it. The trace on /dunk/[id] used to
      // infer progress from side-effects ("measurements exist, so the panel
      // must have run"), which is a guess dressed as a record and could not
      // show a duration. This makes it a record.
      void recordStage({ dunkId, stage: day, primitive, label: stage, detail });
      return inngest.realtime
        .publish(dunkChannel(dunkId).stage, {
          day, primitive, stage, detail, at: new Date().toISOString(),
        })
        .catch(() => undefined);
    };

    // ---------------------------------------------------------------------
    // DAY 2 — NonRetriableError. Some things will never become true by waiting.
    // ---------------------------------------------------------------------
    const biscuit = biscuitById(biscuitId);
    if (!biscuit) {
      throw new NonRetriableError(
        `No such biscuit: "${biscuitId}". The Apparatus works from a catalogue.`
      );
    }
    if (teaTempC > 100) {
      throw new NonRetriableError(
        `Tea at ${teaTempC} C. Water boils at 100 C at sea level, so this is not tea, it is steam, and you have invented something new.`
      );
    }
    if (teaTempC < 40) {
      throw new NonRetriableError(
        `Tea at ${teaTempC} C is not tea, it is a souvenir. Dunking is not performed below 40 C.`
      );
    }

    // ---------------------------------------------------------------------
    // DAY 1 — step.run. Every stage durable and memoised. The Apparatus does
    // not re-dunk: if a later stage retries, the biscuit is not dunked twice.
    // ---------------------------------------------------------------------
    await ping(2, "NonRetriableError", "specimen-accepted", `One ${biscuit.name}. Tea at ${teaTempC.toFixed(0)} C, held under for ${requestedSeconds.toFixed(1)} s. The Apparatus accepts the specimen.`);

    await step.run("open-the-record", async () => {
      await db.insert(dunks).values({
        id: dunkId, dunkerId, dunkerName, biscuitId, teaTempC,
        requestedDepthMm: aimedMm, cupColor, cupText,
        // Rode in on the event, because the edge is the only place that
        // knows it and the edge does not run this function.
        country,
        runId, status: "assaying",
      }).onConflictDoNothing();
    });

    // ---------------------------------------------------------------------
    // DAY 3 — step.invoke. The orchestrator cannot continue without this
    // number, and fan-out cannot return one, so it invokes and waits.
    // ---------------------------------------------------------------------
    await ping(1, "step.run", "record-open", "The record is open. From here the Apparatus does not re-dunk; it cannot.");

    await ping(3, "step.invoke", "capillary-measurement", "Measuring the capillary front. The instrument is unreliable and will be asked up to ten times.");
    const capillary = await step.invoke("measure-capillary-front", {
      function: capillaryService,
      data: { dunkId, biscuitId, teaTempC, immersionMm: aimedMm },
      // Not a number written here. "1m" was, and it was shorter than the
      // child's own retry budget, so a measurement that was still going got
      // cut off -- see WORST_CASE, which the service derives from the very
      // constants that decide how long it can take. The caller cannot now
      // disagree with the callee about that.
      timeout: WORST_CASE,
    }).catch((err: unknown) => {
      // Day 2, and the reason this catch exists at all.
      //
      // A NonRetriableError thrown by the CHILD ends the child. It does not
      // end us: `step.invoke` just sees a failed invocation, and the step
      // retries like any other -- which starts a WHOLE NEW capillary run,
      // eleven more attempts, and so on through this function's own retry
      // budget. Observed directly, with the instrument forced to fail: the
      // child gave up after eleven tries and the parent had a fresh one
      // running 113ms later.
      //
      // The service has already decided this biscuit cannot be measured.
      // Asking it again, slower, is not a plan. Stop here, so The Coroner
      // can write it down and the dunker gets an answer rather than a
      // progress bar.
      //
      // One sentence for every way this can go wrong, deliberately. The
      // child exhausting its eleven attempts and this invoke hitting its
      // timeout are a race -- eleven attempts take longer than a minute
      // once the executor starts requeueing them -- and the dunker does not
      // care which won. They asked for a biscuit to be measured and it was
      // not. The real cause rides along as `cause`, for the logs.
      throw new NonRetriableError(
        "The Capillary Saturation Service could not measure this biscuit. Without the " +
          "Washburn coefficient there is no dunk to run, so this one stops here and nobody " +
          "will be asked to rule on it.",
        { cause: err }
      );
    });

    // ---------------------------------------------------------------------
    // DAY 12 — group.experiment. Fisher's prescribed technique against the
    // reckless vertical plunge. Both variants call a step, as required.
    //
    // "We changed the prompt. Is it actually better?" Here the thing we
    // changed is a grip, and the question is genuinely open: the answer is
    // a verdict that will not arrive until a stranger turns up.
    // ---------------------------------------------------------------------
    await ping(3, "step.invoke", "capillary-measured", `Capillary front measured after ${capillary.attemptsTaken} attempt(s). Carries ${capillary.criticalMm.toFixed(1)} mm of soaked overhang.`);
    await ping(12, "group.experiment", "doctrine-selection", `Lowering the hand. You aimed for ${aimedMm.toFixed(1)} mm; whether the Apparatus holds that depth is not up to you.`);

    const immerse = (hand: Hand) => async () => {
      // The dunker chose the duration and aimed the depth. The experiment
      // decides whether the hand honours that aim or slips past it, which on
      // a Digestive at 82 C is the difference between holding and not.
      const seconds = requestedSeconds;
      const immersionMm = clampDepthMm(hand === "steady" ? aimedMm : aimedMm * SLIP_FACTOR);

      // DAY 5 — sleepUntil. The immersion itself. A real instant, computed
      // from the Washburn coefficient the Capillary Service measured.
      const withdrawAt = await step.run(`schedule-withdrawal-${hand}`, () =>
        new Date(Date.now() + Math.max(seconds, 0.5) * 1000).toISOString()
      );
      await ping(5, "step.sleepUntil", "immersed", `Immersed ${immersionMm.toFixed(1)} mm deep for ${seconds.toFixed(2)} s, withdrawing at ${new Date(withdrawAt).toISOString().slice(11, 23)}.`);
      await step.sleepUntil(`immerse-${hand}`, withdrawAt);

      return { hand, seconds, immersionMm };
    };

    const { result: immersion, variant, experimentRef } = await group.experiment(
      "dunk-doctrine",
      {
        variants: { steady: immerse("steady"), slip: immerse("slip") },
        select: experiment.weighted({ steady: 50, slip: 50 }),
      }
    );

    const doctrine = immersion.hand === "steady" ? "steady hand" : "the hand slipped";

    // ---------------------------------------------------------------------
    // The physics, applied. This is a prediction, not a verdict.
    // ---------------------------------------------------------------------
    const outcome = assessDunk(biscuit, teaTempC, immersion.immersionMm, immersion.seconds);

    // ---------------------------------------------------------------------
    // The biscuit goes on the bench HERE, and this line is the whole reason
    // the order of this function changed.
    //
    // `awaitingWitness()` lists dunks by `status = 'awaiting-witness'`, so
    // this write is the moment a dunk becomes visible to a judge. It used to
    // sit after the twelve-property panel wait, which measured at 201s on
    // average and 314s at worst under load -- so a dunker could submit, open
    // a second browser, refresh the judging deck continuously for minutes,
    // and correctly see nothing. The dunk genuinely was not in the queue.
    //
    // Nothing below needs the panel. `outcome` comes from assessDunk, and
    // the critical depth it uses comes from the Capillary Service, not from
    // the panellists. The twelve-wide wait was narrative ordering, and it
    // was costing the site its only social mechanic.
    // ---------------------------------------------------------------------
    await step.run("record-the-immersion", async () => {
      await db.update(dunks).set({
        doctrine,
        immersionMm: immersion.immersionMm,
        experimentName: experimentRef.experimentName,
        immersionSeconds: immersion.seconds,
        soakedMm: outcome.soakedMm,
        criticalMm: outcome.criticalMm,
        safeSeconds: outcome.safeSeconds,
        predictedSurvival: outcome.survived,
        status: "awaiting-witness",
      }).where(eq(dunks.id, dunkId));
    });

    await ping(5, "step.sleepUntil", "withdrawn", `Withdrawn from ${immersion.immersionMm.toFixed(1)} mm. ${outcome.soakedMm.toFixed(1)} mm soaked against a ${outcome.criticalMm.toFixed(1)} mm limit.`);

    // DAY 7 — hand off to the Kettle, which is throttled and will get to it.
    await step.sendEvent("ask-the-kettle", narrationRequested.create({
      dunkId,
      biscuitName: biscuit.name,
      verdict: outcome.survived ? "survived" : "lost",
      soakedMm: outcome.soakedMm,
      criticalMm: outcome.criticalMm,
      doctrine: immersion.hand === "steady" ? "fisher" : "plunge",
    }));
    await ping(7, "throttle", "kettle-asked", "The Kettle has been asked for a sentence. It boils only so fast.");

    // ---------------------------------------------------------------------
    // DAY 9 — fan-out. Twelve properties, twelve independent runs, one
    // sendEvent. None of them can answer the question on its own.
    //
    // Fired immediately before the waits below, and that adjacency is
    // load-bearing: `waitForEvent` only matches events that arrive AFTER the
    // wait begins. Summon the panel any earlier and a fast panel could
    // report into a wait that has not started yet, and the run would hang
    // until its own timeout on an event it already missed.
    // ---------------------------------------------------------------------
    await ping(9, "fan-out", "panel-summoned", `Summoning ${ASSAY_PROPERTIES.length} assay panellists. None of them can answer the question alone.`);

    await step.sendEvent(
      "summon-the-panel",
      ASSAY_PROPERTIES.map((property) =>
        assayRequested.create({
          dunkId, property, biscuitId, teaTempC,
          doctrine: "fisher", immersionMm: aimedMm,
        })
      )
    );

    // ---------------------------------------------------------------------
    // DAY 4 — waitForEvent, twice, at once.
    //
    // (i) Fan-in: the Crumb Ledger reports when the panel has finished,
    //     because fan-out cannot report anything itself.
    // (ii) The Witness: structural integrity is an empirical claim, and the
    //      Apparatus can predict it but cannot observe it.
    //
    // These run in parallel, and that is a correctness requirement rather
    // than a tidiness one. Run sequentially, whichever wait came second
    // would be deaf for the duration of the first: a stranger ruling while
    // the run was still waiting on the panel would be missed entirely, and
    // the dunk would sit until it timed out as unobserved despite somebody
    // having actually looked at it. Starting both in the same step means
    // neither can miss its event.
    //
    // Neither wait holds a concurrency slot while it waits.
    // ---------------------------------------------------------------------
    await ping(9, "fan-out", "panel-working", "The panel is measuring, and nobody is waiting on it. Fan-out cannot report anything itself, so the Ledger files its own line when the twelfth measurement lands.");
    await ping(4, "step.waitForEvent", "awaiting-witness", "Awaiting a witness. Structural integrity is an empirical claim; a stranger must observe it.");

    // The panel is NOT waited on. It used to be, in a Promise.all beside the
    // witness, and that was the stall.
    //
    // Twelve panellists per dunk, each its own run, against an account-wide
    // ceiling of four executing steps. One production window: 100 runs, 60 of
    // them panellists, for four dunks. They do not block this run's own
    // capillary measurement -- that already happened, above -- but they
    // absolutely block everyone ELSE'S, and with three dunkers online the
    // bench is nothing but aroma assessments while somebody waits to find out
    // whether their biscuit survived.
    //
    // Nothing is lost by letting go. The fan-out still fans out (Day 9) and
    // the ledger still batches it (Day 11); the Ledger now writes the stage
    // note itself, because it is the thing that knows the counts. Two further
    // wrongs this fixes: holding the run open kept `status` non-terminal, so
    // the page kept polling and kept re-entering the navigation race below;
    // and `if (!panel) throw` would FAIL a dunk that already had a verdict in
    // the row, purely because the panel was slow.
    //
    // What is left is the only wait a person is actually inside.
    const witness = await step.waitForEvent("await-the-witness", {
        event: dunkWitnessed,
        // Was `match: "data.dunkId"`, which resumes on ANY ruling for this
        // dunk -- including one that lost the claim in Postgres. The run
        // would then score the experiment with a verdict the record does
        // not hold.
        //
        // `if` sees both events: `event` is this run's trigger, `async` is
        // the incoming ruling, so the filter can insist on the winner. The
        // two options are mutually exclusive in the type system, not merely
        // by convention (ExclusiveKeys, InngestStepTools.d.ts:294).
      if: "async.data.dunkId == event.data.dunkId && async.data.first == true",
      timeout: CONNOISSEUR_AFTER,
    });

    // ---------------------------------------------------------------------
    // Nobody came. The Connoisseur rules.
    //
    // A dunk nobody looks at has no ending, and "unobserved" is a worse
    // answer than a wrong one. So after CONNOISSEUR_AFTER the bot rules on
    // exactly what a human judge sees -- biscuit, heat, depth, duration --
    // and never on the physics, so it can be, and regularly is, wrong.
    //
    // It claims the dunk with the same single UPDATE a person does, so the
    // same arbiter settles the same race: if a stranger committed a verdict
    // in the last moments before the timeout fired, `verdict` is no longer
    // null, this matches nothing, and the human wins. Then it sends the same
    // event through the same Registrar, so the ruling is recorded, counted
    // and attributed identically. The bot gets no privileges.
    // ---------------------------------------------------------------------
    const ruling = witness
      ? { verdict: witness.data.verdict, by: witness.data.witnessedBy, byBot: false }
      : await step.run("the-connoisseur-rules", async () => {
          const call = connoisseurVerdict({
            biscuit,
            teaTempC,
            immersionMm: immersion.immersionMm,
            seconds: immersion.seconds,
          });

          const [claimed] = await db
            .update(dunks)
            .set({ verdict: call, witnessedBy: CONNOISSEUR, witnessedAt: new Date() })
            .where(and(eq(dunks.id, dunkId), isNull(dunks.verdict)))
            .returning({ id: dunks.id });

          if (!claimed) {
            // Beaten on the line by a person. Defer to them.
            const [winner] = await db
              .select({ by: dunks.witnessedBy, verdict: dunks.verdict })
              .from(dunks)
              .where(eq(dunks.id, dunkId))
              .limit(1);
            return {
              verdict: (winner?.verdict as "survived" | "lost") ?? call,
              by: winner?.by ?? "somebody",
              byBot: false,
            };
          }

          await inngest.send(
            dunkWitnessed.create(
              { dunkId, verdict: call, witnessedBy: CONNOISSEUR, first: true },
              { id: `witness:${dunkId}:${CONNOISSEUR}` }
            )
          );

          return { verdict: call, by: CONNOISSEUR, byBot: true };
        });

    if (ruling.byBot) {
      await ping(
        4,
        "step.waitForEvent",
        "connoisseur-ruled",
        connoisseurRemark({
          biscuit,
          teaTempC,
          immersionMm: immersion.immersionMm,
          seconds: immersion.seconds,
        })
      );
    }

    const verdict = ruling.verdict;

    // Note what is NOT set here: verdict, witnessedBy and witnessedAt. The
    // claim in witnessDunk already wrote them, and that write is what decided
    // the race. Two writers to one column is the bug being removed; putting
    // them back here puts the bug back with them.
    // Returns the ledger's running totals as a side-effect of the write that
    // was happening anyway. The run used to report these off the panel event
    // it waited for; it no longer waits, so this is "as far as the panel had
    // got when the verdict was filed" -- which is the truth, and sometimes
    // that truth is zero. Every page reads these from the row, not from here.
    const filed = await step.run("record-the-verdict", async () => {
      const [row] = await db.update(dunks).set({
        status: verdict === "survived" ? "survived" : "lost",
        settledAt: new Date(),
        scored: true,
      }).where(eq(dunks.id, dunkId))
        .returning({
          measurements: dunks.measurements,
          ledgerWrites: dunks.ledgerWrites,
        });
      return row ?? { measurements: 0, ledgerWrites: 0 };
    });

    await ping(12, "inngest.score.experiment", "scored", `${ruling.by} ruled "${verdict}". That ruling is the experiment's score, arriving long after the variant was chosen.`);

    // DAY 12 (ii) — the score. Called at function-body level, outside any
    // step.run, so it is run-scoped and attaches to the chosen variant.
    // The value is somebody's ruling -- a stranger's, or the Connoisseur's
    // if nobody came -- arriving long after the variant was picked.
    await inngest.score.experiment({
      name: "survived",
      value: verdict === "survived",
      experiment: experimentRef,
    });

    await inngest.realtime
      .publish(dunkChannel(dunkId).verdict, {
        verdict,
        soakedMm: outcome.soakedMm,
        criticalMm: outcome.criticalMm,
        doctrine,
      })
      .catch(() => undefined);

    await inngest.realtime
      .publish(apparatusChannel.tally, {
        dunksAttempted: 1,
        biscuitsLost: verdict === "lost" ? 1 : 0,
        latestBiscuit: biscuit.name,
        latestVerdict: verdict,
      })
      .catch(() => undefined);

    // ---------------------------------------------------------------------
    // DAY 2 used to end here, and it was the single biggest source of noise
    // in the whole apparatus.
    //
    // The line was `if (!outcome.survived) throw new NonRetriableError(...)`,
    // on the reasoning that a biscuit at the bottom of a cup of tea cannot be
    // retried. True about biscuits. Wrong about runs. A lost biscuit is this
    // workflow's correct answer roughly a third of the time, and throwing
    // meant:
    //
    //   - every lost biscuit was a FAILED run in Inngest. 15 of them in one
    //     35-minute window, which is every function error in that window, so
    //     "did anything fail?" could not be answered by looking;
    //   - every lost biscuit woke The Coroner, now that it is registered at
    //     all, and the only thing standing between a correct `lost` row and
    //     a death certificate written over it was the ALREADY_SETTLED guard;
    //   - the run returned nothing. Everything below was unreachable for the
    //     outcome that is least boring.
    //
    // Nothing is lost by returning instead. The irreversibility is real and
    // is enforced where it actually lives: the Apparatus does not re-dunk,
    // because `open-the-record` is a step and steps do not re-run.
    //
    // Day 2 is still demonstrated, three times, in the place the primitive is
    // actually for -- a specimen that is not in the catalogue, tea above
    // boiling, tea below drinkable. Those cannot be fixed by trying again.
    // A biscuit that broke is not a fault. It is the news.
    // ---------------------------------------------------------------------

    return {
      dunkId,
      verdict,
      predictedSurvival: outcome.survived,
      reviewerWasWrong: (verdict === "survived") !== outcome.survived,
      variant,
      doctrine,
      immersionSeconds: immersion.seconds,
      soakedMm: outcome.soakedMm,
      criticalMm: outcome.criticalMm,
      capillaryAttempts: capillary.attemptsTaken,
      ledgerWrites: filed.ledgerWrites,
      measurements: filed.measurements,
    };
  }
);
