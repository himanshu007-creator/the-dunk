/**
 * Who is ruling. Asked once, then remembered, following the same shape as
 * loadCup/saveCup in components/cup-customiser.tsx.
 */
const KEY = "the-dunk:witness-name";

export function loadName(): string {
  try {
    return localStorage.getItem(KEY)?.slice(0, 40) ?? "";
  } catch {
    return "";
  }
}

export function saveName(name: string) {
  try {
    localStorage.setItem(KEY, name.slice(0, 40));
  } catch {
    // A refused write just means they get asked again next visit.
  }
}

/**
 * Dunks this browser sent.
 *
 * The real guard is in SQL: awaitingWitness() excludes rows filed under the
 * viewer's `dunker` cookie, and that is what keeps your biscuits off your own
 * bench. This is the second net, for the case the first one cannot see --
 * cookies and localStorage are cleared by different controls, so a browser
 * that has lost its cookie still knows what it dunked, and a browser that has
 * lost this list still has its cookie.
 *
 * Capped, because it only ever has to outlive the queue.
 */
const MINE = "the-dunk:my-dunks";
const KEEP = 40;

export function loadMine(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(MINE) ?? "[]") as unknown;
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function rememberMine(dunkId: string) {
  try {
    const next = [dunkId, ...loadMine().filter((id) => id !== dunkId)].slice(0, KEEP);
    localStorage.setItem(MINE, JSON.stringify(next));
  } catch {
    // A refused write costs nothing: the SQL guard above is the real one.
  }
}
