import DottedMap from "dotted-map";
import { ATLAS, countryFlag, countryName } from "@/lib/atlas";
import { countryStats, worldRoutes, worldTally } from "@/db/queries";
import { WorldArcs, type Country, type Route } from "./world-arcs";

/**
 * Fig. 2 — the bench, worldwide.
 *
 * A world of dots with an arc per route: dunked here, judged there.
 *
 * Three things are deliberate.
 *
 * ONE: the grid is generated on the server and the generator never reaches
 * the browser. `dotted-map` is 729 KB and exists only to turn geography into
 * circles, which is a thing that needs doing once, not once per visitor.
 * What ships is the SVG it produced.
 *
 * TWO: the crop. A whole-world map is about 2:1, so at the width of this
 * page it would be 440 px tall and the hero would be mostly ocean. Cutting
 * to lat -42..66 drops the empty Arctic and Antarctic, keeps every country
 * in the atlas including Sweden, and buys an aspect of 2.55 -- a figure
 * rather than a planet.
 *
 * THREE: `currentColor`. The dots are generated with it rather than a fixed
 * hex, and the SVG is inlined rather than loaded as an <img> data-URI the
 * way the usual recipe does it, because an <img> is a closed box that CSS
 * cannot reach into. Inlined, the map takes its colour from whatever the
 * theme has set, and light and dark both work with no second copy.
 */

const REGION = { lat: { min: -42, max: 66 }, lng: { min: -165, max: 178 } };

/**
 * One country gets a footnote.
 *
 * The DPRK does not have an outbound consumer internet, so a dunk filed from
 * Pyongyang is the one marker on this map that nobody could mistake for a
 * measurement. Rather than quietly let it pass as traffic, it says what it
 * is, and the joke survives being admitted to.
 */
const NOTES: Readonly<Record<string, string>> = { KP: "(pun :)" };

/**
 * Module scope on purpose: one grid is generated per server process, not per
 * request. The output is a pure function of the constants above.
 */
const atlas = new DottedMap({ height: 31, grid: "diagonal", region: REGION });

const GRID = atlas.getSVG({
  radius: 0.22,
  shape: "circle",
  color: "currentColor",
});

/** The generator's own viewBox, so the arcs cannot drift out of register. */
const [, , W, H] = /viewBox="([^"]+)"/.exec(GRID)![1].split(" ").map(Number);

/** The grid's own projection, not a re-derived one. */
function project(code: string) {
  const place = ATLAS[code];
  if (!place) return null;
  // getPin is typed as possibly-undefined: a point outside the crop has
  // nowhere to go. Every entry in ATLAS is inside it, but the check is the
  // difference between a missing dot and NaN in the path data.
  const pin = atlas.getPin({ lat: place.lat, lng: place.lng });
  return pin ? { x: pin.x, y: pin.y } : null;
}

export async function World() {
  const [rows, tally, stats] = await Promise.all([
    worldRoutes(),
    worldTally(),
    countryStats(),
  ]);

  // One marker per country that has done anything, sized by how much. These
  // are what you hover; the arcs are the story between them.
  const busiest = Math.max(1, ...stats.map((s) => s.dunkers + s.judges));

  const countries = stats.flatMap((s): Country[] => {
    const at = project(s.code);
    if (!at) return [];
    return [{
      ...at,
      code: s.code,
      name: countryName(s.code),
      flag: countryFlag(s.code),
      note: NOTES[s.code],
      dunkers: Number(s.dunkers ?? 0),
      judges: Number(s.judges ?? 0),
      dunks: Number(s.dunks ?? 0),
      // Area, not radius, carries the count -- a radius scale makes a
      // country with four times the people look sixteen times as busy.
      weight: Math.sqrt((Number(s.dunkers ?? 0) + Number(s.judges ?? 0)) / busiest),
    }];
  });

  const routes = rows.flatMap((r): Route[] => {
    const from = r.from && project(r.from);
    const to = r.to && project(r.to);
    if (!from || !to || !r.from || !r.to) return [];
    // Dunked and judged in the same country. There is no line to draw
    // between a place and itself, and the loop that stood in for one read
    // as a stray ring snagged on the dot. The country's own marker already
    // carries the count.
    if (r.from === r.to) return [];
    return [{
      from,
      to,
      label: `${countryName(r.from)} → ${countryName(r.to)}`,
      trips: Number(r.trips ?? 1),
    }];
  });

  return (
    <figure className="mt-8 border-t border-line/40 pt-6 md:mt-10">
      <WorldArcs
        grid={GRID}
        width={W}
        height={H}
        routes={routes}
        countries={countries}
      />

      <figcaption className="relative z-10 mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="fig">Fig. 2. The bench, worldwide</span>
        <span className="text-micro text-muted">
          {routes.length === 0 ? (
            "No routes yet — dunk one, and let a stranger rule on it."
          ) : (
            <>
              {Number(tally.countries)} countr{Number(tally.countries) === 1 ? "y" : "ies"}
              {" · "}
              {routes.length} route{routes.length === 1 ? "" : "s"}
              {" · hover a country"}
            </>
          )}
        </span>
      </figcaption>
    </figure>
  );
}

/** Height-matched to the real thing, so streaming it in does not shift the page. */
export function WorldFallback() {
  return (
    <figure className="mt-10 md:mt-14" aria-hidden>
      <div
        className="w-full border border-line/40 bg-sunk/20"
        style={{ aspectRatio: `${W} / ${H}` }}
      />
      <figcaption className="fig mt-3">Fig. 2. The bench, worldwide</figcaption>
    </figure>
  );
}
