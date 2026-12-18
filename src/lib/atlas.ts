/**
 * Where the countries are.
 *
 * Vercel hands us a two-letter country code in `x-vercel-ip-country` and
 * nothing else -- no city, no region, no coordinates -- so to draw anything
 * we need somewhere to put each code on a map. This is that: one
 * representative point per country, close enough to the populated middle of
 * it that a dot reads as "there".
 *
 * Hand-written rather than pulled from a package, because the whole need is
 * ~60 pairs of numbers and the smallest npm option for it is larger than
 * this file by two orders of magnitude.
 *
 * A code we do not know is skipped, never guessed. The alternative -- a
 * default of 0,0 -- puts the visitor in the Gulf of Guinea, which is both
 * wrong and the kind of wrong that looks deliberate.
 */

export type Place = { readonly lat: number; readonly lng: number; readonly name: string };

/**
 * Deliberately bounded by the map's own crop (lat -42..66): the band drops
 * the empty Arctic and Antarctic, so Svalbard and the far north would have
 * nowhere to land even if we listed them.
 */
export const ATLAS: Readonly<Record<string, Place>> = {
  AE: { lat: 23.42, lng: 53.85, name: "United Arab Emirates" },
  AR: { lat: -38.42, lng: -63.62, name: "Argentina" },
  AT: { lat: 47.52, lng: 14.55, name: "Austria" },
  AU: { lat: -25.27, lng: 133.78, name: "Australia" },
  BD: { lat: 23.68, lng: 90.36, name: "Bangladesh" },
  BE: { lat: 50.5, lng: 4.47, name: "Belgium" },
  BR: { lat: -14.24, lng: -51.93, name: "Brazil" },
  CA: { lat: 56.13, lng: -106.35, name: "Canada" },
  CH: { lat: 46.82, lng: 8.23, name: "Switzerland" },
  CL: { lat: -35.68, lng: -71.54, name: "Chile" },
  CN: { lat: 35.86, lng: 104.2, name: "China" },
  CO: { lat: 4.57, lng: -74.3, name: "Colombia" },
  CZ: { lat: 49.82, lng: 15.47, name: "Czechia" },
  DE: { lat: 51.17, lng: 10.45, name: "Germany" },
  DK: { lat: 56.26, lng: 9.5, name: "Denmark" },
  EG: { lat: 26.82, lng: 30.8, name: "Egypt" },
  ES: { lat: 40.46, lng: -3.75, name: "Spain" },
  ET: { lat: 9.15, lng: 40.49, name: "Ethiopia" },
  FI: { lat: 61.92, lng: 25.75, name: "Finland" },
  FR: { lat: 46.23, lng: 2.21, name: "France" },
  GB: { lat: 54.0, lng: -2.0, name: "United Kingdom" },
  GH: { lat: 7.95, lng: -1.02, name: "Ghana" },
  GR: { lat: 39.07, lng: 21.82, name: "Greece" },
  HK: { lat: 22.32, lng: 114.17, name: "Hong Kong" },
  HU: { lat: 47.16, lng: 19.5, name: "Hungary" },
  ID: { lat: -0.79, lng: 113.92, name: "Indonesia" },
  IE: { lat: 53.41, lng: -8.24, name: "Ireland" },
  IL: { lat: 31.05, lng: 34.85, name: "Israel" },
  IN: { lat: 20.59, lng: 78.96, name: "India" },
  IQ: { lat: 33.22, lng: 43.68, name: "Iraq" },
  IR: { lat: 32.43, lng: 53.69, name: "Iran" },
  IT: { lat: 41.87, lng: 12.57, name: "Italy" },
  JP: { lat: 36.2, lng: 138.25, name: "Japan" },
  KE: { lat: -0.02, lng: 37.91, name: "Kenya" },
  KP: { lat: 40.34, lng: 127.51, name: "North Korea" },
  KR: { lat: 35.91, lng: 127.77, name: "South Korea" },
  LK: { lat: 7.87, lng: 80.77, name: "Sri Lanka" },
  MA: { lat: 31.79, lng: -7.09, name: "Morocco" },
  MX: { lat: 23.63, lng: -102.55, name: "Mexico" },
  MY: { lat: 4.21, lng: 101.98, name: "Malaysia" },
  NG: { lat: 9.08, lng: 8.68, name: "Nigeria" },
  NL: { lat: 52.13, lng: 5.29, name: "Netherlands" },
  NO: { lat: 60.47, lng: 8.47, name: "Norway" },
  NP: { lat: 28.39, lng: 84.12, name: "Nepal" },
  NZ: { lat: -40.9, lng: 174.89, name: "New Zealand" },
  PE: { lat: -9.19, lng: -75.02, name: "Peru" },
  PH: { lat: 12.88, lng: 121.77, name: "Philippines" },
  PK: { lat: 30.38, lng: 69.35, name: "Pakistan" },
  PL: { lat: 51.92, lng: 19.15, name: "Poland" },
  PT: { lat: 39.4, lng: -8.22, name: "Portugal" },
  RO: { lat: 45.94, lng: 24.97, name: "Romania" },
  RS: { lat: 44.02, lng: 21.01, name: "Serbia" },
  RU: { lat: 55.75, lng: 48.0, name: "Russia" },
  SA: { lat: 23.89, lng: 45.08, name: "Saudi Arabia" },
  SE: { lat: 60.13, lng: 18.64, name: "Sweden" },
  SG: { lat: 1.35, lng: 103.82, name: "Singapore" },
  TH: { lat: 15.87, lng: 100.99, name: "Thailand" },
  TR: { lat: 38.96, lng: 35.24, name: "Türkiye" },
  TW: { lat: 23.7, lng: 120.96, name: "Taiwan" },
  UA: { lat: 48.38, lng: 31.17, name: "Ukraine" },
  US: { lat: 39.5, lng: -98.35, name: "United States" },
  VN: { lat: 14.06, lng: 108.28, name: "Vietnam" },
  ZA: { lat: -30.56, lng: 22.94, name: "South Africa" },
};

/** The code's country, or the code itself if we have never heard of it. */
export function countryName(code: string): string {
  return ATLAS[code.toUpperCase()]?.name ?? code.toUpperCase();
}

/** Whether we can actually put this code somewhere. */
export function isMappable(code: string | null | undefined): code is string {
  return !!code && code.toUpperCase() in ATLAS;
}

/**
 * The flag, from the code itself.
 *
 * Every ISO-3166 alpha-2 code maps to a pair of Unicode regional indicator
 * symbols, and every platform worth worrying about renders that pair as the
 * flag. "IN" is U+1F1EE U+1F1F3, and the offset from 'A' to the first
 * indicator is a constant.
 *
 * So no flag library, no sprite sheet, no 250 SVGs: the data we already have
 * IS the flag, two characters long, and it inherits the text colour and size
 * like any other glyph.
 */
export function countryFlag(code: string): string {
  const up = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(up)) return "";
  return String.fromCodePoint(
    ...[...up].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)
  );
}
