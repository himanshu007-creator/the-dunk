/**
 * THE DUNK — structural model for immersing a biscuit in tea.
 *
 * Built on the Washburn equation for capillary flow in porous media, which is
 * the equation Len Fisher (University of Bristol) applied to biscuit dunking
 * in Nature, "Physics takes the biscuit" (1999), and for which he received the
 * 1999 Ig Nobel Prize in Physics.
 *
 *   Washburn:  L(t) = sqrt( gamma * D * cos(theta) * t / (4 * eta) )
 *
 * where L is the distance the liquid front has travelled, gamma is surface
 * tension, D the effective hydraulic pore diameter, theta the contact angle
 * and eta the dynamic viscosity.
 *
 * Failure is a cantilever problem, not a wetness problem. The soaked portion
 * of the biscuit hangs off the wet/dry boundary; when its own weight produces
 * a bending moment larger than the soaked section can carry, it snaps off and
 * is lost. Equating the two:
 *
 *   load moment   M   = rho * g * w * h * S^2 / 2      (soaked overhang S)
 *   yield moment  My  = sigma_wet * w * h^2 / 6        (soaked section)
 *   =>  S_crit = sqrt( sigma_wet * h / (3 * rho * g) )
 *
 * Note that width w cancels: a wider biscuit is no safer. Thickness h is what
 * saves you, which is why a Rich Tea is a death sentence and a Bourbon is not.
 *
 * Fisher's prescribed technique -- grip the edge, enter at a shallow angle so
 * the lower face wets and the upper stays dry -- shows up here as a smaller
 * immersion depth. That is the whole of its advantage, and it is a large one.
 *
 * ponytail: linear interpolation over a small property table rather than
 * Vogel/IAPWS correlations. Accurate to well under a percent across 20-100 C,
 * which is far better than our knowledge of a biscuit's pore structure.
 */

/** Contact angle of tea on a baked crumb. Partially wetting. */
const COS_THETA = 0.8;
/** Density of a thoroughly soaked biscuit, kg/m^3. */
const RHO_WET = 1100;
const G = 9.81;

/** Dynamic viscosity (mPa*s) and surface tension (mN/m) of water, by °C. */
const WATER = [
  { t: 20, eta: 1.002, gamma: 72.7 },
  { t: 40, eta: 0.653, gamma: 69.6 },
  { t: 60, eta: 0.467, gamma: 66.2 },
  { t: 70, eta: 0.404, gamma: 64.4 },
  { t: 80, eta: 0.355, gamma: 62.6 },
  { t: 90, eta: 0.315, gamma: 60.7 },
  { t: 100, eta: 0.282, gamma: 58.9 },
];

export type WaterProps = { etaPaS: number; gammaNM: number };

/** Surface tension and viscosity of the tea at a given temperature. */
export function waterProps(tempC: number): WaterProps {
  const t = Math.min(100, Math.max(20, tempC));
  let lo = WATER[0];
  let hi = WATER[WATER.length - 1];
  for (let i = 0; i < WATER.length - 1; i++) {
    if (t >= WATER[i].t && t <= WATER[i + 1].t) {
      lo = WATER[i];
      hi = WATER[i + 1];
      break;
    }
  }
  const span = hi.t - lo.t;
  const f = span === 0 ? 0 : (t - lo.t) / span;
  return {
    etaPaS: (lo.eta + (hi.eta - lo.eta) * f) / 1000,
    gammaNM: (lo.gamma + (hi.gamma - lo.gamma) * f) / 1000,
  };
}

export type Doctrine = "fisher" | "plunge";

export type Biscuit = {
  id: string;
  name: string;
  origin: string;
  /** Effective hydraulic pore diameter of the crumb, micrometres. */
  poreUm: number;
  /** Thickness, mm. The single most protective property. */
  thicknessMm: number;
  /** Flexural strength once soaked, kPa. */
  wetStrengthKPa: number;
  /** A sealed face blocks pores; multiplies effective pore diameter. */
  coating?: { kind: string; poreFactor: number };
  note: string;
};

export const BISCUITS: Biscuit[] = [
  { id: "digestive", name: "Digestive", origin: "United Kingdom", poreUm: 3.0, thicknessMm: 8, wetStrengthKPa: 4, note: "The control sample. All dunking research begins here." },
  { id: "chocolate-digestive", name: "Chocolate Digestive", origin: "United Kingdom", poreUm: 3.0, thicknessMm: 9.5, wetStrengthKPa: 5, coating: { kind: "chocolate", poreFactor: 0.35 }, note: "The chocolate is not a treat. It is a sealant, and it is load-bearing." },
  { id: "rich-tea", name: "Rich Tea", origin: "United Kingdom", poreUm: 2.2, thicknessMm: 5, wetStrengthKPa: 3.5, note: "Thin, and thickness is the only thing that saves you. Dunk with your affairs in order." },
  { id: "hobnob", name: "Hobnob", origin: "United Kingdom", poreUm: 5.5, thicknessMm: 9, wetStrengthKPa: 6, note: "An open oat crumb drinks fast, but oats bind. Structurally confident." },
  { id: "parle-g", name: "Parle-G", origin: "India", poreUm: 2.0, thicknessMm: 5.5, wetStrengthKPa: 4, note: "The best-selling biscuit on Earth. Dunked more times per day than any other object in this study." },
  { id: "marie", name: "Marie", origin: "India / United Kingdom", poreUm: 2.4, thicknessMm: 4.5, wetStrengthKPa: 3, note: "Light, dry, and almost entirely without structural ambition." },
  { id: "bourbon", name: "Bourbon", origin: "United Kingdom", poreUm: 2.2, thicknessMm: 11, wetStrengthKPa: 5, note: "Two biscuits and a layer of filling. Effectively a composite beam." },
  { id: "biscoff", name: "Biscoff", origin: "Belgium", poreUm: 1.8, thicknessMm: 7, wetStrengthKPa: 5.5, note: "Caramelised and dense. Resists the tea on principle." },
  { id: "oreo", name: "Oreo", origin: "United States", poreUm: 2.5, thicknessMm: 9, wetStrengthKPa: 5, coating: { kind: "creme", poreFactor: 0.6 }, note: "Dunked in milk, which is more viscous than tea and therefore slower to ruin it." },
  { id: "graham-cracker", name: "Graham Cracker", origin: "United States", poreUm: 3.5, thicknessMm: 6, wetStrengthKPa: 3.8, note: "Built for crumbing, not for immersion. It knows what it is." },
];

export function biscuitById(id: string): Biscuit | undefined {
  return BISCUITS.find((b) => b.id === id);
}

/**
 * How deep the biscuit sits in the tea, by doctrine.
 * Fisher: edge grip, shallow angle, lower face only.
 * Plunge: held flat and driven straight down, like a cafetiere.
 */
export const IMMERSION_MM: Record<Doctrine, number> = { fisher: 8, plunge: 22 };

/**
 * How deep the dunker is allowed to aim, in mm.
 *
 * The swinging hand maps its arc onto this range, so the shallowest tap is
 * still a real dunk and the deepest is still a biscuit rather than a spoon.
 */
/** What the kettle actually produces, and so the range a reader is judging
    a temperature against. Not BS 6008's 65-80: this is a real cup going
    cold, not a laboratory. */
export const POUR_MIN_C = 58;
export const POUR_MAX_C = 96;

export const DEPTH_MIN_MM = 4;
export const DEPTH_MAX_MM = 26;

/**
 * How much deeper the hand goes when Day 12 draws the `slip` variant.
 *
 * This is the experiment's whole variable: you aim, and the Apparatus either
 * holds your depth or does not. 2.4x turns a cautious 8mm into a reckless
 * 19mm, which is the difference between the two historical doctrines.
 */
export const SLIP_FACTOR = 2.4;

export const clampDepthMm = (mm: number) =>
  Math.min(DEPTH_MAX_MM, Math.max(DEPTH_MIN_MM, mm));

export const DOCTRINE_LABEL: Record<Doctrine, string> = {
  fisher: "Fisher (edge grip, shallow entry)",
  plunge: "Vertical plunge (reckless)",
};

/** Washburn coefficient k, in m^2/s, such that L(t) = sqrt(k * t). */
export function washburnCoefficient(biscuit: Biscuit, tempC: number): number {
  const { etaPaS, gammaNM } = waterProps(tempC);
  const poreM = (biscuit.poreUm * (biscuit.coating?.poreFactor ?? 1)) * 1e-6;
  return (gammaNM * poreM * COS_THETA) / (4 * etaPaS);
}

/** Distance the tea front has wicked above the tea line, in mm. */
export function wickedMm(biscuit: Biscuit, tempC: number, seconds: number): number {
  if (seconds <= 0) return 0;
  return Math.sqrt(washburnCoefficient(biscuit, tempC) * seconds) * 1000;
}

/** Total soaked overhang after a dunk of this duration, in mm. */
export function soakedMm(
  biscuit: Biscuit,
  tempC: number,
  seconds: number,
  immersionMm: number
): number {
  return immersionMm + wickedMm(biscuit, tempC, seconds);
}

/**
 * The soaked overhang this biscuit can carry before it snaps, in mm.
 * S_crit = sqrt( sigma_wet * h / (3 * rho * g) )
 */
export function criticalSoakMm(biscuit: Biscuit): number {
  const sigma = biscuit.wetStrengthKPa * 1000;
  const h = biscuit.thicknessMm / 1000;
  return Math.sqrt((sigma * h) / (3 * RHO_WET * G)) * 1000;
}

/**
 * The longest survivable dunk, in seconds. Zero means the biscuit cannot
 * survive even touching the tea at this depth: the immersion alone has
 * already exceeded what the biscuit can carry.
 */
export function safeDunkSeconds(biscuit: Biscuit, tempC: number, immersionMm: number): number {
  const headroomMm = criticalSoakMm(biscuit) - immersionMm;
  if (headroomMm <= 0) return 0;
  const headroomM = headroomMm / 1000;
  return (headroomM * headroomM) / washburnCoefficient(biscuit, tempC);
}

export type DunkOutcome = {
  survived: boolean;
  soakedMm: number;
  criticalMm: number;
  safeSeconds: number;
  /** Fraction of the biscuit's structural budget consumed. 1.0 is failure. */
  integrity: number;
};

/** Does the biscuit survive a dunk of this duration? */
export function assessDunk(
  biscuit: Biscuit,
  tempC: number,
  immersionMm: number,
  seconds: number
): DunkOutcome {
  const soaked = soakedMm(biscuit, tempC, seconds, immersionMm);
  const critical = criticalSoakMm(biscuit);
  return {
    survived: soaked < critical,
    soakedMm: soaked,
    criticalMm: critical,
    safeSeconds: safeDunkSeconds(biscuit, tempC, immersionMm),
    integrity: soaked / critical,
  };
}
