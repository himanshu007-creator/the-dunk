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
