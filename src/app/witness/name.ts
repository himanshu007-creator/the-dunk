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

/**
 * Whether they have been asked at all, which is not the same as having a
 * name.
 *
 * Someone who chose to dunk anonymously stores an empty string, and
 * `loadName()` cannot tell that apart from never having been asked -- so
 * without this the /play gate would ask them again on every single visit,
 * which is precisely the nag it was built to avoid. The key EXISTING is the
 * answer; what is in it is a separate question.
 */
export function nameAnswered(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    // No storage at all: treat it as answered so nobody is trapped behind a
    // form that cannot remember them.
    return true;
  }
}

/**
 * The same name, in a cookie, so the server can read it.
 *
 * /history has to ask "what has this person ruled on?", and the honest
 * answer for rulings made before `witnessedById` existed is "the ones filed
 * under this name" -- which a server component cannot know, because
 * localStorage is not sent with the request. One cookie fixes that.
 *
 * Deliberately not HttpOnly: the client is the one writing it, and it holds
 * a name somebody chose to print next to their verdicts, not a credential.
 */
export const NAME_COOKIE = "dunker_name";

export function saveName(name: string) {
  const trimmed = name.slice(0, 40);
  try {
    localStorage.setItem(KEY, trimmed);
  } catch {
    // A refused write just means they get asked again next visit.
  }
  try {
    document.cookie =
      `${NAME_COOKIE}=${encodeURIComponent(trimmed)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  } catch {
    // Cookies off. /history then falls back to id-only matching, which is
    // correct, just thinner for anything ruled before this existed.
  }
}

/**
 * True when localStorage knows a name the cookie does not.
 *
 * Only possible for people who judged before the cookie existed. /history
 * uses it to heal itself once, rather than showing them none of the rulings
 * they actually made.
 */
export function cookieBehindName(): boolean {
  try {
    const stored = localStorage.getItem(KEY);
    if (!stored) return false;
    return !document.cookie.split("; ").some((c) => c.startsWith(`${NAME_COOKIE}=`));
  } catch {
    return false;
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
