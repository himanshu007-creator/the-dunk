import { describe, expect, it } from "vitest";
import {
  BISCUITS, IMMERSION_MM, assessDunk, biscuitById, criticalSoakMm, safeDunkSeconds,
  waterProps, wickedMm,
} from "./washburn";

const digestive = biscuitById("digestive")!;
const chocDigestive = biscuitById("chocolate-digestive")!;
const richTea = biscuitById("rich-tea")!;
const bourbon = biscuitById("bourbon")!;

describe("water properties", () => {
  it("thins and loses surface tension as it heats", () => {
    const cold = waterProps(20);
    const hot = waterProps(100);
    expect(hot.etaPaS).toBeLessThan(cold.etaPaS);
    expect(hot.gammaNM).toBeLessThan(cold.gammaNM);
  });

  it("clamps outside the tabulated range", () => {
    expect(waterProps(5)).toEqual(waterProps(20));
    expect(waterProps(150)).toEqual(waterProps(100));
  });
});

describe("Washburn wicking", () => {
  it("advances with the square root of time", () => {
    const a = wickedMm(digestive, 80, 1);
    const b = wickedMm(digestive, 80, 4);
    expect(b / a).toBeCloseTo(2, 5); // 4x the time, 2x the distance
  });

  it("is monotonic in time", () => {
    let prev = 0;
    for (const t of [0, 0.5, 1, 2, 4, 8]) {
      const now = wickedMm(digestive, 80, t);
      expect(now).toBeGreaterThanOrEqual(prev);
      prev = now;
    }
  });

  it("wicks faster in hotter tea, because thinner liquid flows sooner", () => {
    expect(wickedMm(digestive, 95, 3)).toBeGreaterThan(wickedMm(digestive, 60, 3));
  });

  it("stays in a physically plausible range for a 3 second dunk", () => {
    const mm = wickedMm(digestive, 80, 3);
    expect(mm).toBeGreaterThan(5);
    expect(mm).toBeLessThan(40);
  });
});

describe("structural limit", () => {
  it("rewards thickness, the only property that saves you", () => {
    expect(criticalSoakMm(bourbon)).toBeGreaterThan(criticalSoakMm(richTea));
  });

  it("is independent of width, because width cancels in the cantilever", () => {
    // Encoded by the model having no width term at all.
    expect(Object.keys(digestive)).not.toContain("widthMm");
  });
});

describe("immersion depth", () => {
  it("Fisher's shallow entry outlasts the vertical plunge for every biscuit", () => {
    for (const b of BISCUITS) {
      expect(safeDunkSeconds(b, 80, IMMERSION_MM.fisher)).toBeGreaterThan(safeDunkSeconds(b, 80, IMMERSION_MM.plunge));
    }
  });

  it("gives Fisher a large, not marginal, advantage on a digestive", () => {
    const ratio = safeDunkSeconds(digestive, 80, IMMERSION_MM.fisher) / safeDunkSeconds(digestive, 80, IMMERSION_MM.plunge);
    expect(ratio).toBeGreaterThan(3);
  });
});

describe("coating", () => {
  it("lets a chocolate digestive outlast a plain one", () => {
    expect(safeDunkSeconds(chocDigestive, 80, IMMERSION_MM.fisher))
      .toBeGreaterThan(safeDunkSeconds(digestive, 80, IMMERSION_MM.fisher));
  });
});

describe("assessDunk", () => {
  it("agrees with safeDunkSeconds either side of the boundary", () => {
    const safe = safeDunkSeconds(digestive, 80, IMMERSION_MM.fisher);
    expect(assessDunk(digestive, 80, IMMERSION_MM.fisher, safe * 0.9).survived).toBe(true);
    expect(assessDunk(digestive, 80, IMMERSION_MM.fisher, safe * 1.1).survived).toBe(false);
  });

  it("reports integrity crossing 1.0 exactly at failure", () => {
    const safe = safeDunkSeconds(digestive, 80, IMMERSION_MM.fisher);
    expect(assessDunk(digestive, 80, IMMERSION_MM.fisher, safe).integrity).toBeCloseTo(1, 6);
  });

  it("loses a Rich Tea sooner than a Bourbon under identical conditions", () => {
    expect(safeDunkSeconds(richTea, 85, IMMERSION_MM.plunge))
      .toBeLessThan(safeDunkSeconds(bourbon, 85, IMMERSION_MM.plunge));
  });
});

describe("the catalogue is dunkable", () => {
  it("gives every biscuit a survivable Fisher dunk, and none an eternal one", () => {
    for (const b of BISCUITS) {
      const s = safeDunkSeconds(b, 80, IMMERSION_MM.fisher);
      expect(s, `${b.name} should be dunkable`).toBeGreaterThan(0.5);
      expect(s, `${b.name} should not be invincible`).toBeLessThan(120);
    }
  });
});
