import { DEPTH_MAX_MM, POUR_MAX_C, POUR_MIN_C, type Biscuit } from "@/lib/washburn";

/**
 * BISCUIT-CONNOISSEUR-BOT.
 *
 * Nobody turns up at three in the morning to judge a stranger's biscuit, and
 * a dunk that nobody looks at is a dunk with no ending. So after two minutes
 * on the bench, the Connoisseur rules, and the dunker gets their answer.
 *
 * The important design decision is what it is NOT allowed to see.
 *
 * It would be trivial to hand it `predictedSurvival` and have it agree with
 * the physics every time. That bot would be useless: it could never be told
 * it was wrong, its accuracy would be a meaningless 100%, and the one joke
 * the whole site is built on -- a confident stranger publicly corrected by a
 * cantilever equation -- would quietly stop working for every dunk it
 * touched.
 *
 * So it judges on exactly what a human sees on the card: which biscuit, how
 * hot the tea looked, how deep they went, how long they held it. No Washburn
 * coefficient, no critical soak depth, no pore diameter. Just the four
 * things on the face of the card and a pub opinion about them.
 *
 * It is therefore a genuinely different model from `assessDunk`, and it is
 * wrong often enough to be interesting -- roughly where a person would also
 * hesitate, because it is built from the same folk heuristics a person uses.
 * When it is wrong, the site tells it so, by name, like anyone else.
 *
 * Deterministic on purpose: the same dunk always gets the same ruling, so
 * the bot can be unit tested and nobody has to wonder whether a verdict was
 * a coin toss.
 */

/** The name that appears in the ledger, and on the card. */
export const CONNOISSEUR = "Biscuit-Connoisseur-Bot";

/**
 * How long a dunk sits unloved before the Connoisseur steps in.
 *
 * One minute, down from two. Two was chosen when the dunk also waited on the
 * twelve-wide assay panel, so the wait a person actually felt was the slower
 * of the two and shortening this one changed nothing. The panel is off that
 * path now, so this is the whole of the wait, and it is the number that
 * decides how long a dunk can go unanswered.
 */
export const CONNOISSEUR_AFTER = "1m";

/** Only what a judge can actually see on the card. */
export type CardFace = {
  biscuit: Biscuit;
  teaTempC: number;
  immersionMm: number;
  seconds: number;
};

/**
 * Where the fence sits.
 *
 * Measured, not chosen. Summed raw, the terms below average about -3, so the
 * first version of this bot condemned 85% of all dunks while only 58% of
 * them actually fail. A judge that says "lost" five times in six is not a
 * pessimist, it is broken, and no dunker would believe it.
 *
 * Swept against assessDunk over 92,000 dunks spanning every biscuit, every
 * temperature, every depth and every duration the interface allows. At 2.25
 * the bot calls "held" on 41.4% against a true rate of 42.3% -- so it is
 * honestly calibrated -- while agreeing with the physics 82.5% of the time.
 *
 * Wrong about one dunk in six. Credible enough to be worth arguing with,
 * wrong often enough that being corrected in public still means something.
 */
const OPTIMISM = 2.25;

/**
 * A pub opinion, scored.
 *
 * Positive points mean "it held". The weights are folk wisdom, not physics:
 * thick biscuits survive, long dunks kill, hot tea is dangerous, chocolate
 * helps. All true as tendencies, none of them the actual equation, which is
 * exactly why the bot can be wrong.
 */
export function connoisseurScore({ biscuit, teaTempC, immersionMm, seconds }: CardFace): number {
  // Thickness is the thing everyone knows about. A Rich Tea is a wafer and a
  // Bourbon is a girder, and the bot believes that as hard as any drinker.
  const thickness = (biscuit.thicknessMm - 6.5) * 0.55;

  // Time is the other thing everyone knows. Past about three seconds, a
  // person starts to wince -- so that is where the bot starts to wince.
  const held = -(seconds - 3) * 0.75;

  // Depth, judged the way it looks: a dip is fine, a plunge is reckless.
  // Normalised against the deepest the hand can go, not against the biscuit.
  const depth = -(immersionMm / DEPTH_MAX_MM) * 2.2;

  // Steam. The card shows heat as steam, so the bot reads it as a drinker
  // would: steaming tea is dangerous tea. It does not know that hot tea is
  // thin tea, which is the counter-intuitive bit the physics page exists to
  // explain -- and not knowing it is precisely how the bot gets caught out.
  const heat = -((teaTempC - POUR_MIN_C) / (POUR_MAX_C - POUR_MIN_C)) * 1.4;

  // A sealed face is visibly a seal. Everyone can see the chocolate.
  const seal = biscuit.coating ? 1.2 : 0;

  return thickness + held + depth + heat + seal + OPTIMISM;
}

/**
 * The ruling. Ties go to the biscuit, because the Connoisseur is an
 * optimist and because a hung panel should not condemn a biscuit.
 */
export function connoisseurVerdict(face: CardFace): "survived" | "lost" {
  return connoisseurScore(face) >= 0 ? "survived" : "lost";
}

/**
 * How sure it sounds, for the sentence on the page. Confidence is distance
 * from the fence: a score near zero is a genuine coin-toss of a biscuit.
 */
export function connoisseurRemark(face: CardFace): string {
  const score = connoisseurScore(face);
  const verdict = score >= 0 ? "survived" : "lost";
  const sure = Math.abs(score);
  const name = face.biscuit.name;

  if (sure < 0.6) {
    return verdict === "survived"
      ? `Too close to call on a ${name}. Nobody came, so the Connoisseur called it held, on the principle that a biscuit is innocent until proven soggy.`
      : `Too close to call on a ${name}. Nobody came, and the Connoisseur has seen that depth end badly before.`;
  }
  if (sure < 1.8) {
    return verdict === "survived"
      ? `A ${name} at ${face.seconds.toFixed(1)} s. The Connoisseur has seen worse survive, and ruled accordingly.`
      : `A ${name} held under for ${face.seconds.toFixed(1)} s. The Connoisseur winced and ruled against it.`;
  }
  return verdict === "survived"
    ? `A ${name} barely wetted. The Connoisseur did not need the full two minutes for this one.`
    : `${face.immersionMm.toFixed(0)} mm of ${name} in tea for ${face.seconds.toFixed(1)} s. The Connoisseur has already written the obituary.`;
}
