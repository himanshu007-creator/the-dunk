/**
 * What makes a Hobnob look like a Hobnob.
 *
 * The ten silhouettes have always been correct and have always looked
 * identical, because the figure drew one generic ring of six docker holes
 * over every one of them. A docker hole is not decoration: it is there to
 * let steam out of the dough, and how many there are and where they sit is
 * as particular to a biscuit as its outline.
 *
 * So these are the real markings, not invented ones. Three of the ten have
 * no docker holes at all — a Hobnob's surface is oats, a Parle-G is embossed
 * lettering, a Biscoff is moulded relief — and drawing holes on them was the
 * single biggest reason the catalogue read as one biscuit ten times.
 *
 * Coordinates sit inside each silhouette's measured bounds, so nothing
 * spills past an edge at any point in the morph.
 */

const C = 100;

/** n marks evenly round a circle of radius r. */
const ring = (n: number, r: number, phase = 0): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = phase + (i / n) * Math.PI * 2;
    return [C + Math.cos(a) * r, C + Math.sin(a) * r];
  });

const Holes = ({ at, r = 3.4 }: { at: [number, number][]; r?: number }) => (
  <g fill="var(--art-ink)" opacity="0.3">
    {at.map(([x, y]) => (
      <circle key={`${x.toFixed(1)}-${y.toFixed(1)}`} cx={x} cy={y} r={r} />
    ))}
  </g>
);

export const MARKS: Record<string, React.ReactNode> = {
  // ~20 holes, a wheat ear, and the name stamped across it.
  digestive: (
    <>
      <Holes at={[...ring(14, 42), ...ring(6, 21, 0.4)]} />
      <text
        x={C}
        y={C + 3}
        textAnchor="middle"
        fontSize="13"
        letterSpacing="1.5"
        fill="var(--art-ink)"
        opacity="0.42"
        fontFamily="Georgia, serif"
      >
        McVITIE&apos;S
      </text>
    </>
  ),

  // The same biscuit under a slab of chocolate, so the crumb barely shows.
  "chocolate-digestive": (
    <>
      <circle cx={C} cy={C} r="58" fill="#4a2c17" opacity="0.92" />
      {/* The combed waves a chocolate coater leaves. Drawn as a light pass
          over a dark one rather than dark-on-dark: #30190c on #4a2c17 is a
          1.4:1 difference and renders as a flat brown slab. */}
      <g fill="none" opacity="0.5">
        {[-38, -19, 0, 19, 38].map((dy) => (
          <g key={dy}>
            <path
              d={`M ${C - 48} ${C + dy} q 16 -8 32 0 t 32 0`}
              stroke="#8a5a2e"
              strokeWidth="3"
            />
            <path
              d={`M ${C - 48} ${C + dy + 4} q 16 -8 32 0 t 32 0`}
              stroke="#2a1508"
              strokeWidth="2.4"
            />
          </g>
        ))}
      </g>
    </>
  ),

  // 22 holes: twelve outside, ten inside. The thinnest of the ten.
  "rich-tea": <Holes at={[...ring(12, 36), ...ring(10, 18, 0.3)]} r={3} />,

  // No dockers at all. Oats, pressed flat and broken at the edge.
  hobnob: (
    <g fill="var(--art-crumb-dark)" opacity="0.75">
      {ring(9, 48, 0.2).concat(ring(7, 31, 0.9), ring(4, 14, 0.5)).map(([x, y], i) => (
        <ellipse
          key={`${x.toFixed(1)}-${y.toFixed(1)}`}
          cx={x}
          cy={y}
          rx={7 - (i % 3)}
          ry={4 - (i % 2)}
          transform={`rotate(${(i * 47) % 180} ${x} ${y})`}
        />
      ))}
    </g>
  ),

  // No dockers. The best-selling biscuit on earth, and it says so.
  "parle-g": (
    <>
      <rect
        x="44"
        y="74"
        width="112"
        height="52"
        rx="3"
        fill="none"
        stroke="var(--art-ink)"
        strokeWidth="2"
        opacity="0.3"
      />
      <text
        x={C}
        y="107"
        textAnchor="middle"
        fontSize="26"
        letterSpacing="2"
        fill="var(--art-ink)"
        opacity="0.42"
        fontFamily="Georgia, serif"
      >
        Parle-G
      </text>
    </>
  ),

  // A plain round edge with an inset Greek-key band, and sixteen holes.
  marie: (
    <>
      <circle
        cx={C}
        cy={C}
        r="46"
        fill="none"
        stroke="var(--art-ink)"
        strokeWidth="1.6"
        opacity="0.3"
      />
      <circle
        cx={C}
        cy={C}
        r="40"
        fill="none"
        stroke="var(--art-ink)"
        strokeWidth="1"
        opacity="0.22"
        strokeDasharray="4 3"
      />
      <Holes at={ring(16, 28)} r={2.8} />
      <text
        x={C}
        y={C + 4}
        textAnchor="middle"
        fontSize="12"
        letterSpacing="2"
        fill="var(--art-ink)"
        opacity="0.4"
        fontFamily="Georgia, serif"
      >
        MARIE
      </text>
    </>
  ),

  // Ten holes in two rows of five, and the name down the middle.
  bourbon: (
    <>
      <rect
        x="28"
        y="70"
        width="144"
        height="60"
        rx="2"
        fill="none"
        stroke="#2a1708"
        strokeWidth="2"
        opacity="0.5"
      />
      <g fill="#2a1708" opacity="0.6">
        {[0, 1].flatMap((row) =>
          [0, 1, 2, 3, 4].map((col) => (
            <circle
              key={`${row}-${col}`}
              cx={46 + col * 27}
              cy={row === 0 ? 82 : 118}
              r="3.2"
            />
          ))
        )}
      </g>
      <text
        x={C}
        y="105"
        textAnchor="middle"
        fontSize="19"
        letterSpacing="3"
        fill="#2a1708"
        opacity="0.75"
        fontFamily="Georgia, serif"
      >
        BOURBON
      </text>
    </>
  ),

  // No dockers. Moulded relief and a caramelised, almost lacquered face.
  biscoff: (
    <>
      <rect
        x="36"
        y="66"
        width="128"
        height="68"
        rx="4"
        fill="none"
        stroke="var(--art-ink)"
        strokeWidth="1.8"
        opacity="0.26"
      />
      <g stroke="var(--art-ink)" strokeWidth="1.4" fill="none" opacity="0.3">
        <path d={`M 52 ${C} q 24 -18 48 0 t 48 0`} />
        <path d={`M 52 ${C + 16} q 24 -18 48 0 t 48 0`} />
        <path d={`M 52 ${C - 16} q 24 -18 48 0 t 48 0`} />
      </g>
    </>
  ),

  // Ninety-odd rim ridges and twelve florets, which is the whole design.
  oreo: (
    <>
      <circle
        cx={C}
        cy={C}
        r="52"
        fill="none"
        stroke="#0f0d0e"
        strokeWidth="9"
        opacity="0.5"
        strokeDasharray="1.6 2.1"
      />
      <circle
        cx={C}
        cy={C}
        r="40"
        fill="none"
        stroke="#0f0d0e"
        strokeWidth="1.6"
        opacity="0.75"
      />
      <g fill="#0f0d0e" opacity="0.65">
        {ring(12, 32).map(([x, y], i) => (
          <path
            key={`${x.toFixed(1)}-${y.toFixed(1)}`}
            d={`M ${x} ${y - 6} l 3.4 5.2 l 6 0.9 l -4.4 4.3 l 1 6 l -5.4 -2.8 l -5.4 2.8 l 1 -6 l -4.4 -4.3 l 6 -0.9 Z`}
            transform={`rotate(${i * 30} ${x} ${y})`}
          />
        ))}
        <circle cx={C} cy={C} r="13" fill="none" stroke="#0f0d0e" strokeWidth="1.6" />
        <path
          d={`M ${C - 9} ${C} h 18 M ${C} ${C - 9} v 18`}
          stroke="#0f0d0e"
          strokeWidth="1.6"
          fill="none"
        />
      </g>
    </>
  ),

  // Forty-four holes in a six-row quincunx, and the score line it snaps on.
  "graham-cracker": (
    <>
      <line
        x1={C}
        y1="52"
        x2={C}
        y2="148"
        stroke="var(--art-ink)"
        strokeWidth="1.6"
        opacity="0.32"
        strokeDasharray="3 4"
      />
      <g fill="var(--art-ink)" opacity="0.3">
        {Array.from({ length: 6 }).flatMap((_, row) =>
          Array.from({ length: row % 2 === 0 ? 8 : 7 }).map((_, col) => (
            <circle
              key={`${row}-${col}`}
              cx={60 + col * 11.4 + (row % 2 === 0 ? 0 : 5.7)}
              cy={62 + row * 15.2}
              r="2.4"
            />
          ))
        )}
      </g>
    </>
  ),
};
