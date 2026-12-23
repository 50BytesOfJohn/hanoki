import { useId } from "react";

import { BUSH_PATH } from "#/components/grain-shapes";

type Slope = readonly [light: string, shade: string];

/** The same four evenings the screenshots were taken in front of, so the glass in each window
 *  picks up the colours it is standing in. */
export const evenings = {
  plum: {
    sky: ["#241430", "#4a2b55", "#a46a86"],
    glow: "#f0b7a0",
    hills: [
      ["#6d4470", "#432748"],
      ["#94597a", "#51305a"],
      ["#dba39a", "#7a4668"],
    ],
  },
  ember: {
    sky: ["#31140f", "#6b3020", "#c06a32"],
    glow: "#ffb765",
    hills: [
      ["#8a4a2c", "#54261d"],
      ["#b9682f", "#6b2f1e"],
      ["#e2a255", "#8f431f"],
    ],
  },
  moss: {
    sky: ["#17241e", "#355142", "#9db08a"],
    glow: "#f0e3a6",
    hills: [
      ["#4f6f58", "#2c4536"],
      ["#7b9670", "#3f5d47"],
      ["#cfdcae", "#5f8259"],
    ],
  },
  sea: {
    sky: ["#0b1b28", "#24495e", "#7ba7ac"],
    glow: "#e6d9ae",
    hills: [
      ["#3f6b7c", "#244356"],
      ["#5f8f93", "#2c4f60"],
      ["#a8c9b9", "#3d6a70"],
    ],
  },
  dusk: {
    sky: ["#171020", "#3a3440", "#8f7a5c"],
    glow: "#d9a35c",
    hills: [
      ["#6f8369", "#4b4a42"],
      ["#a9b683", "#7a6440"],
      ["#dae5af", "#ae702d"],
    ],
  },
} satisfies Record<string, { sky: readonly string[]; glow: string; hills: readonly Slope[] }>;

export type Evening = keyof typeof evenings;

// Centre, ground line, scale and which hill colour. Back to front.
const bushes = [
  [330, 860, 0.95, 0],
  [1180, 850, 1.1, 0],
  [820, 930, 0.8, 1],
  [60, 950, 1.0, 1],
  [1450, 960, 0.85, 1],
  [420, 1010, 0.8, 2],
  [1080, 1030, 1.0, 2],
] as const;

// The same, with a gap under the words for the sun to go down in.
const sunsetBushes = [
  [640, 900, 0.72, 0],
  [1180, 850, 1.1, 0],
  [-50, 910, 0.8, 1],
  [960, 960, 0.9, 1],
  [330, 1050, 0.82, 2],
  [820, 1070, 0.8, 2],
  [1390, 1030, 1.0, 2],
] as const;

const stars = [
  [90, 150, 1.6],
  [210, 330, 1.1],
  [335, 95, 1.2],
  [470, 240, 1.8],
  [560, 70, 1],
  [690, 60, 1.6],
  [905, 88, 1.1],
  [1040, 52, 1.7],
  [1190, 96, 1.1],
  [1330, 60, 1.5],
  [1405, 180, 1.1],
] as const;

/** What hangs in each sky, and whether its bushes are mirrored, so no two evenings match. */
const skies: Record<Evening, { light?: "moon" | "sun" | "stars"; isMirrored?: boolean }> = {
  plum: { light: "moon" },
  ember: { light: "sun" },
  moss: {},
  sea: { light: "stars", isMirrored: true },
  dusk: { light: "sun" },
};

/** A sky with bushes along the bottom, filling whatever it is placed in. Its top edge is a hedge
 *  that rises over whatever comes before it: one surface, cut out by a mask in styles.css. */
export function Landscape({ evening }: { evening: Evening }) {
  const id = useId();
  const { sky, glow, hills } = evenings[evening];
  const { light, isMirrored } = skies[evening];
  return (
    <div
      aria-hidden
      className="landscape"
      data-evening={evening}
      style={{
        background: `radial-gradient(60% 55% at 74% 74%, color-mix(in oklab, ${glow} 75%, transparent), transparent), linear-gradient(${sky[0]} 4%, ${sky[1]} 55%, ${sky[2]})`,
      }}
    >
      {light === "moon" && <span className="moon" style={{ background: glow }} />}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio={evening === "dusk" ? "xMidYMax slice" : "xMidYMin slice"}
      >
        <defs>
          {hills.map(([light, shade], i) => (
            <linearGradient key={light} id={`${id}-${i}`} x2="1" y2="1">
              <stop stopColor={light} />
              <stop offset="1" stopColor={shade} />
            </linearGradient>
          ))}
        </defs>
        {light === "stars" &&
          stars.map(([x, y, r]) => (
            <circle key={x} cx={x} cy={y} r={r} fill={glow} opacity={0.8} />
          ))}
        {light === "sun" && (
          <circle
            cx={evening === "ember" ? 285 : 700}
            cy={evening === "ember" ? 672 : 700}
            r={evening === "ember" ? 96 : 120}
            fill={glow}
            opacity={0.8}
          />
        )}
        <g transform={isMirrored ? "matrix(-1 0 0 1 1440 0)" : undefined}>
          {(evening === "ember" ? sunsetBushes : bushes).map(([x, ground, scale, hill]) => (
            <path
              key={x}
              d={BUSH_PATH}
              fill={`url(#${id}-${hill})`}
              transform={`translate(${x} ${ground}) scale(${scale}) translate(-614 -814)`}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
