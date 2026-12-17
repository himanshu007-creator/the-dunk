import { describe, expect, it } from "vitest";
import {
  CONNOISSEUR,
  connoisseurRemark,
  connoisseurScore,
  connoisseurVerdict,
} from "./connoisseur";
import {
  BISCUITS, DEPTH_MAX_MM, DEPTH_MIN_MM, POUR_MAX_C, POUR_MIN_C, assessDunk, biscuitById,
} from "./washburn";

/**
 * The Connoisseur has one job and one trap.
 *
 * The job: rule on a dunk nobody came to look at.
 * The trap: being so good at it that it is never wrong, which would quietly
 * kill the only joke the site has -- a confident judge corrected in public.
 *
 * So the interesting assertions here are not "it gets this one right". They
 * are about the SHAPE of its fallibility, measured against the physics over
 * the whole space of dunks a person can actually make.
 */

/** Every dunk the interface permits, on a coarse grid. */
function* everyDunk() {
  for (const biscuit of BISCUITS) {
    for (let t = POUR_MIN_C; t <= POUR_MAX_C; t += 6) {
      for (let mm = DEPTH_MIN_MM; mm <= DEPTH_MAX_MM; mm += 3) {
        for (let s = 0.5; s <= 10; s += 1.5) {
          yield { biscuit, teaTempC: t, immersionMm: mm, seconds: s };
        }
      }
    }
  }
}

describe("Biscuit-Connoisseur-Bot", () => {
  it("is deterministic: the same dunk always gets the same ruling", () => {
    for (const face of everyDunk()) {
      expect(connoisseurVerdict(face)).toBe(connoisseurVerdict(face));
    }
  });

  it("disagrees with the physics often enough to be worth correcting", () => {
    let total = 0;
    let agreed = 0;
    for (const face of everyDunk()) {
      const truth = assessDunk(
        face.biscuit, face.teaTempC, face.immersionMm, face.seconds
      ).survived;
      total += 1;
      if ((connoisseurVerdict(face) === "survived") === truth) agreed += 1;
    }
    const rate = agreed / total;

    // Not an oracle: if it ever agrees with assessDunk everywhere, someone
    // has wired predictedSurvival into it and the joke is dead.
    expect(rate).toBeLessThan(0.95);
    // Not a coin either. A bot that is right half the time is noise, and
    // nobody would believe a word it says.
    expect(rate).toBeGreaterThan(0.55);
  });

  it("is calibrated, not just accurate: it condemns about as often as the tea does", () => {
    // The first version of this bot scored 72.9% agreement and looked fine,
    // while calling "lost" on 85% of all dunks against a true failure rate
    // of 58%. Accuracy hid a hanging judge. This is the assertion that
    // would have caught it, so it is the one worth keeping.
    let total = 0, saidHeld = 0, trulyHeld = 0;
    for (const face of everyDunk()) {
      total += 1;
      if (connoisseurVerdict(face) === "survived") saidHeld += 1;
      if (assessDunk(face.biscuit, face.teaTempC, face.immersionMm, face.seconds).survived)
        trulyHeld += 1;
    }
    expect(Math.abs(saidHeld - trulyHeld) / total).toBeLessThan(0.1);
  });

  it("never reads the physics: identical card faces rule identically", () => {
    // Two biscuits with the same visible properties must get the same
    // ruling even where the real physics differs, because the bot is only
    // allowed to see the card. This is the actual information barrier.
    const a = { ...BISCUITS[0], poreUm: 1, wetStrengthKPa: 99 };
    const b = { ...BISCUITS[0], poreUm: 9, wetStrengthKPa: 0.1 };
    const face = { teaTempC: 80, immersionMm: 12, seconds: 3 };
    expect(connoisseurVerdict({ ...face, biscuit: a }))
      .toBe(connoisseurVerdict({ ...face, biscuit: b }));
  });

  it("holds the opinions it claims to hold", () => {
    const base = { biscuit: biscuitById("digestive")!, teaTempC: 75, immersionMm: 10, seconds: 3 };
    // Longer is worse.
    expect(connoisseurScore({ ...base, seconds: 8 }))
      .toBeLessThan(connoisseurScore({ ...base, seconds: 1 }));
    // Deeper is worse.
    expect(connoisseurScore({ ...base, immersionMm: 24 }))
      .toBeLessThan(connoisseurScore({ ...base, immersionMm: 5 }));
    // Thicker is better.
    expect(connoisseurScore({ ...base, biscuit: biscuitById("bourbon")! }))
      .toBeGreaterThan(connoisseurScore({ ...base, biscuit: biscuitById("rich-tea")! }));
    // A seal helps.
    expect(connoisseurScore({ ...base, biscuit: biscuitById("chocolate-digestive")! }))
      .toBeGreaterThan(connoisseurScore({ ...base, biscuit: biscuitById("digestive")! }));
  });

  it("calls both ways across the catalogue, rather than always saying one thing", () => {
    const calls = new Set([...everyDunk()].map(connoisseurVerdict));
    expect([...calls].sort()).toEqual(["lost", "survived"]);
  });

  it("always has something to say, and says it about this biscuit", () => {
    for (const biscuit of BISCUITS) {
      const remark = connoisseurRemark({ biscuit, teaTempC: 80, immersionMm: 14, seconds: 4 });
      expect(remark.length).toBeGreaterThan(20);
      expect(remark).toContain(biscuit.name);
    }
  });

  it("signs its rulings with a name the ledger can group on", () => {
    expect(CONNOISSEUR).toBe("Biscuit-Connoisseur-Bot");
  });
});
