import { drawPose, type Layer } from "../draw";
import type { Mascot } from "../types";

// Hanoki's own bush (design/brand/src/bush.png) in pixels: three lobes, sage running into earth.
const COLUMNS = 21;
const ROWS = 15;

// a to d are leaves, light to shaded; e and f are where they turn to earth.
const BODY = [
  "      aaaaa       ",
  "     aabbabb      ",
  "    aabbbbbbc     ",
  "    abbbabbbcbbb  ",
  " aaacbbbbbbccbbbe ",
  "aabbcbbbbbbcbbebee",
  "abbbbcbbbbbcbebeee",
  "bbabbccbbbccbbeeef",
  "bcbbcbbcccbceeefef",
  " dcddcdddcdcefeff ",
];
// Low and wide: before a jump, after a landing, asleep.
const SQUASHED = [
  "       aaaaaa       ",
  "     aabbabbbb      ",
  "    aabbbbbbbbcbbb  ",
  " aaacbbbabbbbbccbbe ",
  "aabbcbbbbbbbbcbbebee",
  "abbbbcbbbbbbbcbebeee",
  "bcbbcbbccbbccbeeefef",
  " dcddcddddccdcefeff ",
];
const EYES = ["k  k", "k  k"];
const EYES_SHUT = ["k  k"];
const FEET = ["ll      ll"];
const FEET_APART = ["ll         ll"];
const FEET_TOGETHER = ["ll ll", "ll ll"];
const FLOWER = [" p ", "pep", " p "];
const BUD = ["p"];
const LEAF = ["aa"];
const LEAF_TURNED = ["a", "a"];
const Z = ["zzzz", "  z ", " z  ", "zzzz"];
const Z_SMALL = ["z"];

const pose = (...layers: Layer[]) => drawPose(COLUMNS, ROWS, ...layers);

const body: Layer = [BODY, 1, 4];
const feet: Layer = [FEET, 5, 14];
const eyes: Layer = [EYES, 9, 9];

const stand = pose(body, eyes, feet);
const blink = pose(body, [EYES_SHUT, 9, 10], feet);
const lookBack = pose(body, [EYES, 5, 9], feet);
const lookUp = pose(body, [EYES, 9, 7], feet);
const stride = pose(body, eyes, [FEET_APART, 4, 14]);
const pass = pose([BODY, 1, 3], [EYES, 9, 8], [FEET_TOGETHER, 8, 13]);
const crouch = pose([SQUASHED, 0, 6], [EYES, 9, 10], feet);
const jump = pose(body, [EYES, 9, 8], [FEET, 5, 14]);

// Sitting on the ground with its eyes shut, it could be any bush.
const hidden = pose([BODY, 1, 5]);
const peek = pose([BODY, 1, 5], [EYES, 9, 10]);
const peekBack = pose([BODY, 1, 5], [EYES, 5, 10]);

const asleep: Layer[] = [
  [SQUASHED, 0, 7],
  [EYES_SHUT, 9, 12],
];
const sleepIn = pose(...asleep);
const sleepSmallZ = pose(...asleep, [Z_SMALL, 15, 6]);
const sleepBigZ = pose(...asleep, [Z, 16, 1]);

const rustleLeft = pose([BODY, 0, 4], [EYES_SHUT, 8, 10], feet);
const rustleRight = pose([BODY, 2, 4], [EYES_SHUT, 10, 10], feet, [LEAF, 1, 4]);
const leafFalls = pose(body, [EYES, 5, 9], feet, [LEAF_TURNED, 1, 7]);
const leafLands = pose(body, [EYES, 5, 10], feet, [LEAF, 0, 14]);

const budding = pose(body, [EYES_SHUT, 9, 10], feet, [BUD, 4, 9], [BUD, 8, 5], [BUD, 16, 8]);
const blooming = pose(body, eyes, feet, [FLOWER, 3, 8], [FLOWER, 7, 4], [FLOWER, 15, 7]);
const bloomingBlink = pose(
  body,
  [EYES_SHUT, 9, 10],
  feet,
  [FLOWER, 3, 8],
  [FLOWER, 7, 4],
  [FLOWER, 15, 7],
);

const hop = [
  { pose: crouch, ms: 140 },
  { pose: jump, ms: 80, step: 1, lift: 2 },
  { pose: jump, ms: 120, step: 1, lift: 4 },
  { pose: jump, ms: 80, step: 1, lift: 2 },
  { pose: crouch, ms: 120, step: 1 },
];

export const bush: Mascot = {
  id: "bush",
  name: "Bush",
  columns: COLUMNS,
  rows: ROWS,
  palette: {
    a: "oklch(from var(--hk-icon-sage) 0.86 0.09 h)",
    b: "oklch(from var(--hk-icon-sage) 0.75 0.1 h)",
    c: "oklch(from var(--hk-icon-sage) 0.63 0.09 h)",
    d: "oklch(from var(--hk-icon-sage) 0.5 0.075 h)",
    e: "color-mix(in oklab, var(--hk-icon-earth) 45%, oklch(from var(--hk-icon-sage) 0.75 0.1 h))",
    f: "var(--hk-icon-earth)",
    k: "var(--hk-panel)",
    l: "color-mix(in oklab, var(--hk-icon-earth) 65%, var(--hk-panel))",
    p: "var(--hk-ink)",
    z: "var(--hk-muted)",
  },
  still: stand,
  walk: {
    frames: [
      { pose: stride, ms: 170, step: 1 },
      { pose: pass, ms: 170, step: 1 },
    ],
  },
  acts: [
    // Stands and blinks.
    {
      weight: 4,
      repeat: [1, 3],
      frames: [
        { pose: stand, ms: 1800 },
        { pose: blink, ms: 130 },
        { pose: stand, ms: 900 },
      ],
    },
    // Looks around.
    {
      weight: 3,
      frames: [
        { pose: stand, ms: 500 },
        { pose: lookBack, ms: 1100 },
        { pose: blink, ms: 130 },
        { pose: lookUp, ms: 1300 },
        { pose: stand, ms: 500 },
      ],
    },
    { weight: 2, repeat: [1, 3], frames: hop },
    // Rustles, and watches the leaf it lost.
    {
      weight: 2,
      frames: [
        { pose: rustleLeft, ms: 110 },
        { pose: rustleRight, ms: 110 },
        { pose: rustleLeft, ms: 110 },
        { pose: rustleRight, ms: 110 },
        { pose: leafFalls, ms: 350 },
        { pose: leafLands, ms: 1200 },
        { pose: stand, ms: 400 },
      ],
    },
    // Pretends to be an ordinary bush.
    {
      weight: 2,
      frames: [
        { pose: crouch, ms: 160 },
        { pose: hidden, ms: 3200 },
        { pose: peek, ms: 700 },
        { pose: peekBack, ms: 700 },
        { pose: hidden, ms: 2400 },
        { pose: peek, ms: 500 },
        { pose: crouch, ms: 160 },
      ],
    },
    {
      weight: 1,
      frames: [
        { pose: blink, ms: 300 },
        { pose: budding, ms: 500 },
        { pose: blooming, ms: 2600 },
        { pose: bloomingBlink, ms: 130 },
        { pose: blooming, ms: 2200 },
        { pose: budding, ms: 400 },
      ],
    },
    // Naps.
    {
      weight: 1,
      repeat: [5, 10],
      frames: [
        { pose: sleepIn, ms: 900 },
        { pose: sleepSmallZ, ms: 700 },
        { pose: sleepBigZ, ms: 1100 },
      ],
    },
  ],
  greet: {
    frames: [
      { pose: crouch, ms: 100 },
      { pose: jump, ms: 80, lift: 2 },
      { pose: jump, ms: 120, lift: 4 },
      { pose: jump, ms: 80, lift: 2 },
      { pose: crouch, ms: 120 },
      { pose: budding, ms: 200 },
      { pose: blooming, ms: 1800 },
      { pose: budding, ms: 200 },
      { pose: stand, ms: 400 },
    ],
  },
};
