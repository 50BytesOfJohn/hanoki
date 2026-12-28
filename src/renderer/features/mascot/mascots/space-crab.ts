import { drawPose, type Layer } from "../draw";
import type { Mascot, Pose } from "../types";

// Poko: a hermit crab that moved into a miniature 1960s space reentry capsule.
const COLUMNS = 24;
const ROWS = 15;

// a is the silver antenna; u cobalt nose; w, c, d glossy enamel light to shaded;
// r vermilion stripe; m brass porthole & gold-foil rim; y amber glow & starlight;
// p, o, s coral-tangerine crab (highlight, body, shadow); k glossy eyes;
// q cyan radio ping; z smoke and sleep Zs.
const ANTENNA = ["a  ", " a ", "  a"];
const ANTENNA_BENT = [" a ", " a ", "  a"];
const SIGNAL_NEAR = ["q", "q"];
const SIGNAL_FAR = ["q  ", " q ", "q  "];

const CAPSULE = [
  "   uu      ",
  "  uwwcc    ",
  " cwwwccrr  ",
  "cwwmyyccrr ",
  "cwcmyyccrm ",
  "cdccmmccdm ",
  " ddccccddm ",
  "  dddddddm ",
  "   ddddddm ",
];
const CAPSULE_DIM = [
  "   uu      ",
  "  uwwcc    ",
  " cwwwccrr  ",
  "cwwmddccrr ",
  "cwcmddccrm ",
  "cdccmmccdm ",
  " ddccccddm ",
  "  dddddddm ",
  "   ddddddm ",
];
const CAPSULE_BRIGHT = [
  "   uu      ",
  "  uwwcc    ",
  " cwwwccrr  ",
  "cwwmwwccrr ",
  "cwcmwyccrm ",
  "cdccmmccdm ",
  " ddccccddm ",
  "  dddddddm ",
  "   ddddddm ",
];

const EYES = ["wk  wk", "kk  kk", " o  o "];
const EYES_BACK = ["kw  kw", "kk  kk", " o  o "];
const EYES_UP = ["ww  ww", "kk  kk", " o  o "];
const EYES_WIDE = ["wk  wk", "kw  kw", " o  o "];
const EYES_SHUT = ["      ", "kk  kk", " o  o "];
const PEEK_EYES = ["wk wk", "kk kk", "ppoop"];
const PEEK_BACK = ["kw kw", "kk kk", "ppoop"];

const BODY = [" ppoop ", "oooooop", "sooooop", " ssooo "];
const BODY_TUCKED = [" ppoop", "ooooop", "soooos"];

const CLAW_OPEN = ["  pp", " po ", " poo", " soo"];
const CLAW_SNIP = ["  pp", " ppo", " poo", " soo"];
const CLAW_WAVE_A = [" pp ", "p p ", "poo ", "so  "];
const CLAW_WAVE_B = ["  pp", " p p", " oop", " os "];

const LEGS = [" s s s ", "s  s  s"];
const LEGS_WIDE = ["s  s  s ", "s   s  s"];
const LEGS_TUCKED = [" s s s ", "  s s  "];
const LEGS_HOVER = [" s s s"];

const THRUST_A = ["  ro", " ryo", "ro  "];
const THRUST_B = [" ro ", "oyr ", "r   "];
const PUFF = ["z ", " z"];

const STAR_SMALL = ["y"];
const STAR_BIG = [" y ", "ywy", " y "];
const Z_SMALL = ["z"];
const Z_BIG = ["zzz", " z ", "zzz"];

const pose = (...layers: Layer[]) => drawPose(COLUMNS, ROWS, ...layers);

const shell = (top: number, drawing: Pose = CAPSULE, antenna: Pose = ANTENNA): Layer[] => [
  [antenna, 2, top],
  [drawing, 2, top + 2],
];

const crab = (
  top: number,
  eyes: Pose = EYES,
  claw: Pose = CLAW_OPEN,
  legs: Pose = LEGS,
): Layer[] => [
  [eyes, 14, top + 4],
  [BODY, 12, top + 7],
  [claw, 19, top + 7],
  [legs, 12, top + 11],
];

const standing = (
  eyes?: Pose,
  claw?: Pose,
  capsule: Pose = CAPSULE,
  antenna: Pose = ANTENNA,
): Layer[] => [...shell(2, capsule, antenna), ...crab(2, eyes, claw)];

const stand = pose(...standing());
const blink = pose(...standing(EYES_SHUT));
const lookBack = pose(...standing(EYES_BACK));
const lookUp = pose(...standing(EYES_UP));
const snip = pose(...standing(EYES, CLAW_SNIP));
const snipBlink = pose(...standing(EYES_SHUT, CLAW_SNIP));

// Scuttle walk cycle: legs alternate wide and tucked, capsule bobs 1px.
const stride = pose(...shell(2), ...crab(2, EYES, CLAW_OPEN, LEGS_WIDE));
const pass = pose(...shell(1), ...crab(1, EYES, CLAW_SNIP, LEGS_TUCKED));

// Radio ping from the antenna tip.
const pingA = pose(...standing(EYES, CLAW_OPEN, CAPSULE_BRIGHT, ANTENNA_BENT), [SIGNAL_NEAR, 1, 1]);
const pingB = pose(...standing(EYES_UP, CLAW_OPEN, CAPSULE_BRIGHT, ANTENNA), [SIGNAL_FAR, 0, 0]);
const pingListen = pose(...standing(EYES_WIDE, CLAW_SNIP, CAPSULE, ANTENNA_BENT), [
  STAR_SMALL,
  2,
  0,
]);

// Retracts into the capsule like an abandoned mini space pod.
const crouch = pose(...shell(3), [EYES_SHUT, 14, 7], [BODY_TUCKED, 12, 10], [LEGS_TUCKED, 12, 13]);
const hidden = pose(...shell(4, CAPSULE));
const hiddenDim = pose(...shell(4, CAPSULE_DIM));
const peek = pose(...shell(4, CAPSULE), [PEEK_EYES, 13, 11]);
const peekBack = pose(...shell(4, CAPSULE), [PEEK_BACK, 13, 11]);

// Micro-thruster hover.
const hoverStart = pose(
  ...shell(2, CAPSULE_BRIGHT),
  [EYES_WIDE, 14, 6],
  [BODY, 12, 9],
  [CLAW_SNIP, 19, 9],
  [LEGS_HOVER, 12, 13],
  [THRUST_A, 0, 11],
);
const hoverA = pose(
  ...shell(1, CAPSULE_BRIGHT, ANTENNA_BENT),
  [EYES_WIDE, 14, 5],
  [BODY, 12, 8],
  [CLAW_OPEN, 19, 8],
  [LEGS_HOVER, 12, 12],
  [THRUST_B, 0, 10],
);
const hoverB = pose(
  ...shell(1, CAPSULE, ANTENNA),
  [EYES_UP, 14, 5],
  [BODY, 12, 8],
  [CLAW_SNIP, 19, 8],
  [LEGS_HOVER, 12, 12],
  [THRUST_A, 0, 10],
);
const hoverLand = pose(...standing(EYES_SHUT, CLAW_OPEN), [PUFF, 0, 12]);

// Catches a tiny falling star.
const starHigh = pose(...standing(EYES_UP, CLAW_OPEN), [STAR_SMALL, 21, 1]);
const starMid = pose(...standing(EYES_UP, CLAW_OPEN), [STAR_BIG, 20, 3]);
const starCatch = pose(
  ...shell(2, CAPSULE_BRIGHT),
  [EYES_WIDE, 14, 6],
  [BODY, 12, 9],
  [CLAW_WAVE_A, 19, 5],
  [LEGS, 12, 13],
  [STAR_BIG, 20, 2],
);
const starGone = pose(...standing(EYES, CLAW_SNIP), [STAR_SMALL, 22, 0]);

// Naps inside the pod.
const nap = pose(...shell(4, CAPSULE_DIM));
const napSmallZ = pose(...shell(4, CAPSULE_DIM), [Z_SMALL, 6, 3]);
const napBigZ = pose(...shell(4, CAPSULE_DIM), [Z_BIG, 7, 0]);

// Greet: excited claw wave + antenna ping.
const waveA = pose(
  ...shell(2, CAPSULE_BRIGHT, ANTENNA_BENT),
  [EYES_WIDE, 14, 6],
  [BODY, 12, 9],
  [CLAW_WAVE_A, 19, 5],
  [LEGS, 12, 13],
  [SIGNAL_NEAR, 1, 1],
);
const waveB = pose(
  ...shell(1, CAPSULE_BRIGHT),
  [EYES, 14, 5],
  [BODY, 12, 8],
  [CLAW_WAVE_B, 19, 4],
  [LEGS_TUCKED, 12, 12],
  [SIGNAL_FAR, 0, 0],
);

export const spaceCrab: Mascot = {
  id: "space-crab",
  name: "Space crab",
  columns: COLUMNS,
  rows: ROWS,
  palette: {
    a: "oklch(from var(--hk-icon-earth) 0.74 0.025 calc(h + 185))",
    u: "oklch(from var(--hk-icon-earth) 0.54 0.16 calc(h + 188))",
    w: "oklch(from var(--hk-icon-earth) 0.97 0.012 h)",
    c: "oklch(from var(--hk-icon-earth) 0.89 0.025 h)",
    d: "oklch(from var(--hk-icon-earth) 0.72 0.03 h)",
    r: "oklch(from var(--hk-icon-earth) 0.62 0.19 calc(h - 34))",
    m: "oklch(from var(--hk-icon-earth) 0.76 0.13 calc(h + 16))",
    y: "oklch(from var(--hk-icon-earth) 0.91 0.14 calc(h + 26))",
    p: "oklch(from var(--hk-icon-earth) 0.82 0.14 calc(h - 14))",
    o: "oklch(from var(--hk-icon-earth) 0.70 0.17 calc(h - 22))",
    s: "oklch(from var(--hk-icon-earth) 0.54 0.14 calc(h - 26))",
    k: "oklch(from var(--hk-icon-earth) 0.18 0.015 h)",
    q: "oklch(from var(--hk-icon-earth) 0.79 0.12 calc(h + 135))",
    z: "var(--hk-muted)",
  },
  still: stand,
  walk: {
    frames: [
      { pose: stride, ms: 130, step: 1 },
      { pose: pass, ms: 130, step: 1 },
    ],
  },
  acts: [
    // Stands, blinks, and snips its big claw.
    {
      weight: 4,
      repeat: [1, 3],
      frames: [
        { pose: stand, ms: 1200 },
        { pose: blink, ms: 130 },
        { pose: stand, ms: 600 },
        { pose: snip, ms: 160 },
        { pose: stand, ms: 180 },
        { pose: snip, ms: 160 },
        { pose: stand, ms: 700 },
      ],
    },
    // Sends a radio ping from its capsule antenna and listens for a reply.
    {
      weight: 3,
      frames: [
        { pose: stand, ms: 300 },
        { pose: pingA, ms: 180 },
        { pose: pingB, ms: 220 },
        { pose: pingA, ms: 180 },
        { pose: pingB, ms: 240 },
        { pose: pingListen, ms: 900 },
        { pose: snipBlink, ms: 150 },
        { pose: stand, ms: 400 },
      ],
    },
    // Looks around curiously.
    {
      weight: 3,
      frames: [
        { pose: lookBack, ms: 900 },
        { pose: blink, ms: 130 },
        { pose: lookUp, ms: 1000 },
        { pose: stand, ms: 500 },
      ],
    },
    // Retracts into the capsule and peeks back out.
    {
      weight: 2,
      frames: [
        { pose: crouch, ms: 160 },
        { pose: hidden, ms: 1800 },
        { pose: hiddenDim, ms: 1200 },
        { pose: peek, ms: 700 },
        { pose: peekBack, ms: 700 },
        { pose: hidden, ms: 1400 },
        { pose: peek, ms: 500 },
        { pose: crouch, ms: 160 },
      ],
    },
    // Fires its micro-thrusters for a tiny zero-G hop.
    {
      weight: 2,
      frames: [
        { pose: crouch, ms: 140 },
        { pose: hoverStart, ms: 140, lift: 1 },
        { pose: hoverA, ms: 160, step: 1, lift: 3 },
        { pose: hoverB, ms: 160, step: 1, lift: 3 },
        { pose: hoverA, ms: 160, step: 1, lift: 2 },
        { pose: hoverStart, ms: 140, lift: 1 },
        { pose: hoverLand, ms: 320 },
        { pose: stand, ms: 400 },
      ],
    },
    // Snips at a passing shooting star.
    {
      weight: 2,
      frames: [
        { pose: starHigh, ms: 450 },
        { pose: starMid, ms: 400 },
        { pose: starCatch, ms: 320, lift: 1 },
        { pose: starGone, ms: 450 },
        { pose: stand, ms: 500 },
      ],
    },
    // Naps inside the space capsule.
    {
      weight: 1,
      repeat: [4, 8],
      frames: [
        { pose: nap, ms: 800 },
        { pose: napSmallZ, ms: 700 },
        { pose: napBigZ, ms: 1000 },
      ],
    },
  ],
  // Enthusiastic double-wave and celebratory antenna ping.
  greet: {
    frames: [
      { pose: crouch, ms: 100 },
      { pose: waveA, ms: 180, lift: 2 },
      { pose: waveB, ms: 200, lift: 2 },
      { pose: waveA, ms: 180, lift: 1 },
      { pose: waveB, ms: 200, lift: 1 },
      { pose: snip, ms: 180 },
      { pose: stand, ms: 450 },
    ],
  },
};
