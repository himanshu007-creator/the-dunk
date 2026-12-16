/**
 * Biscuit silhouettes, as SVG path data.
 *
 * One path per entry in `BISCUITS` (src/lib/washburn.ts), drawn on a shared
 * 200×200 box so MorphSVGPlugin can interpolate between any two of them.
 *
 * These are authored as paths rather than converted from `<circle>` and
 * `<rect>` at runtime: `MorphSVGPlugin.convertToPath()` works, but a converted
 * circle and a converted rect have their points in places that make the morph
 * travel through an ugly intermediate. Hand-drawn, every shape is four cubic
 * segments starting at twelve o'clock and running clockwise, so corresponding
 * points correspond and a digestive becomes a bourbon by stretching rather
 * than by turning inside out.
 *
 * The differences are deliberately coarse — proportion and corner radius, not
 * scalloped edges. At hero size, cycling once per second, that is what reads.
 */

/** Every silhouette is drawn in this box. */
export const SHAPE_BOX = 200;

/** Keyed by `Biscuit.id`. */
export const BISCUIT_SHAPES: Record<string, string> = {
  // Round, and the reference against which the rest are judged.
  digestive:
    "M 100 38 C 134.2 38 162 65.8 162 100 C 162 134.2 134.2 162 100 162 C 65.8 162 38 134.2 38 100 C 38 65.8 65.8 38 100 38 Z",

  // Fractionally larger: it is a digestive wearing a coat.
  "chocolate-digestive":
    "M 100 34 C 136.4 34 166 63.6 166 100 C 166 136.4 136.4 166 100 166 C 63.6 166 34 136.4 34 100 C 34 63.6 63.6 34 100 34 Z",

  // Small and thin. Nothing about it is reassuring.
  "rich-tea":
    "M 100 48 C 128.7 48 152 71.3 152 100 C 152 128.7 128.7 152 100 152 C 71.3 152 48 128.7 48 100 C 48 71.3 71.3 48 100 48 Z",

  // Round with a restless edge — the oat crumb, hinted at by a wobble.
  hobnob:
    "M 100 36 C 133 33 167 67 164 100 C 167 133 133 167 100 164 C 67 167 33 133 36 100 C 33 67 67 33 100 36 Z",

  // A wide rounded rectangle. Half the planet's dunking happens to this shape.
  "parle-g":
    "M 100 52 C 158 52 172 66 172 100 C 172 134 158 148 100 148 C 42 148 28 134 28 100 C 28 66 42 52 100 52 Z",

  // Round, light, slightly smaller than a digestive.
  marie:
    "M 100 44 C 130.9 44 156 69.1 156 100 C 156 130.9 130.9 156 100 156 C 69.1 156 44 130.9 44 100 C 44 69.1 69.1 44 100 44 Z",

  // Long, flat and squared off: effectively a composite beam.
  bourbon:
    "M 100 62 C 176 62 184 70 184 100 C 184 130 176 138 100 138 C 24 138 16 130 16 100 C 16 70 24 62 100 62 Z",

  // Rectangular and dense, with the corners knocked off.
  biscoff:
    "M 100 56 C 166 56 176 68 176 100 C 176 132 166 144 100 144 C 34 144 24 132 24 100 C 24 68 34 56 100 56 Z",

  // Round, and thicker than it looks, because there are two of them.
  oreo:
    "M 100 40 C 133.1 40 160 66.9 160 100 C 160 133.1 133.1 160 100 160 C 66.9 160 40 133.1 40 100 C 40 66.9 66.9 40 100 40 Z",

  // Nearly square, built for crumbing rather than immersion.
  "graham-cracker":
    "M 100 46 C 148 46 154 58 154 100 C 154 142 148 154 100 154 C 52 154 46 142 46 100 C 46 58 52 46 100 46 Z",
};

/**
 * The cup, as one closed outline with the handle included.
 *
 * A separate handle subpath would morph independently and arrive late, so the
 * handle is a bulge in the same contour — which is also roughly how a cup
 * looks from the side.
 */
export const CUP_SHAPE =
  "M 36 64 L 164 64 L 157 100 C 180 98 192 108 192 122 C 192 138 178 147 152 144 L 144 158 C 142 168 134 172 124 172 L 76 172 C 66 172 58 168 56 158 L 36 64 Z";

/** Morph order for the hero: the cycle ends on the cup, then begins again. */
export const MORPH_ORDER = [
  "digestive",
  "parle-g",
  "hobnob",
  "bourbon",
  "rich-tea",
  "oreo",
  "biscoff",
  "marie",
  "graham-cracker",
  "chocolate-digestive",
] as const;
