import { drawPose, type Layer } from "../draw";
import type { Mascot, Pose } from "../types";

// A pocket scholar owl in a sage scarf: reads a tiny book, sips tea, hoots, and puffs into an orb.
const COLUMNS = 22;
const ROWS = 15;

// f, e, d are slate-blue plumage (light, mid, shadow); c and b are parchment-cream face and belly;
// g and h are the sage scarf; o and a are amber eyes, beak and feet; k is pupil/eyelid; w is glint;
// r and t are the terracotta book cover and tea; n is a sage musical note; z is sleep/steam.
const HEAD = [
  "fe       ef ",
  " efffffffe  ",
  "efcccfcccfe ",
  "efcccccccccd",
  "efcccccccccd",
  "efcccccccccd",
  "edccccccccbd",
];
const HEAD_BACK = [
  " fe       ef",
  "  efffffffe ",
  " efcccfcccfe",
  "dccccccccfe ",
  "dccccccccfe ",
  "dccccccccfe ",
  "dbcccccccd  ",
];

const EYES = ["wk   wk", "ok o ok", "   o   "];
const EYES_SHUT = ["       ", "kk o kk", "   o   "];
const EYES_HAPPY = ["kk   kk", "   o   ", "       "];
const EYES_UP = ["ok   ok", "wk o wk", "   o   "];
const EYES_DOWN = ["       ", "ok o ok", "kk o kk"];
const EYES_HOOT = ["kk   kk", "   a   ", "   o   "];
const EYES_BACK = ["kw   kw", "ko o ko", "   o   "];
const EYES_BACK_SHUT = ["       ", "kk o kk", "   o   "];

const SCARF = ["gggggggggh", "   ghh    ", "   ghh    "];
const SCARF_SWAY = ["gggggggggh", "  ghh     ", "  ghh     "];

const BODY = ["  efccccccbd ", " efeccccccbd ", "defeccccccbde", "deedbbccbbbde", " dd  dbbbbd  "];
const WING_UP = ["fefe          efe", " defe        efd ", "  de          ed "];

const FEET = ["oo   oo"];
const FEET_APART = ["oo     oo"];
const FEET_TOGETHER = ["oo oo"];

// Sitting with feet kicked forward, for tea.
const SIT_BODY = [
  "  efccccccbd ",
  " efeccccccbd ",
  "defeccccccbde",
  "deedbbccbbbde",
  "  ddoobboobd ",
];
const CUP = [" cbcb", "ecttc", "dcccc", "  bbb"];
const STEAM_LOW = [" w", "w "];
const STEAM_HIGH = ["z ", " w"];

// Puffed into a round sleepy orb.
const ORB_HEAD = [
  " fe       ef ",
  "  efffffffe  ",
  " efcccfcccfe ",
  "efcccccccccbd",
  "efcccccccccbd",
  "edcccccccccbd",
];
const ORB_BODY = [
  " ggggggggggh ",
  "efefghhccccbd",
  "defeghhccccbd",
  "deedbbbccbbbd",
  "  ddoobboobd ",
];

// Tiny open terracotta book held in front.
const BOOK = [" rccc rcc", "errccrrcc", "d rrrrrr ", "   tttt  "];
const BOOK_FLIP = [" rcc  wcc", "errccrrcc", "d rrrrrr ", "   tttt  "];

const NOTE = ["  nn", "  n ", "nnn ", "nn  "];
const NOTE_HIGH = [" nn", " n ", "nn "];
const Z_SMALL = ["z"];
const Z_BIG = ["zzzz", "  z ", " z  ", "zzzz"];

const pose = (...layers: Layer[]) => drawPose(COLUMNS, ROWS, ...layers);

const head = (top: number, eyes: Pose = EYES): Layer[] => [
  [HEAD, 4, top],
  [eyes, 7, top + 4],
];

const headBack = (top: number, eyes: Pose = EYES_BACK): Layer[] => [
  [HEAD_BACK, 4, top],
  [eyes, 6, top + 4],
];

const standing = (top = 1, eyes: Pose = EYES, scarf: Pose = SCARF, feet: Pose = FEET): Layer[] => [
  ...head(top, eyes),
  [BODY, 2, top + 8],
  [scarf, 4, top + 7],
  [feet, 6, 14],
];

const stand = pose(...standing());
const blink = pose(...standing(1, EYES_SHUT));
const happy = pose(...standing(1, EYES_HAPPY));
const lookUp = pose(...standing(1, EYES_UP));
const lookBack = pose(...headBack(1), [BODY, 2, 9], [SCARF, 4, 8], [FEET, 6, 14]);
const lookBackBlink = pose(
  ...headBack(1, EYES_BACK_SHUT),
  [BODY, 2, 9],
  [SCARF, 4, 8],
  [FEET, 6, 14],
);

const stride = pose(...standing(1, EYES, SCARF_SWAY, FEET_APART));
const pass = pose(...standing(0, EYES, SCARF, FEET_TOGETHER));
const crouch = pose(...head(2, EYES), [BODY, 2, 9], [SCARF, 4, 8], [FEET, 6, 14]);
const flutter = pose(
  ...head(0, EYES_HAPPY),
  [BODY, 2, 8],
  [WING_UP, 0, 7],
  [SCARF_SWAY, 4, 7],
  [FEET_TOGETHER, 7, 13],
);

const hootA = pose(...standing(1, EYES_HOOT), [NOTE, 16, 4]);
const hootB = pose(...standing(1, EYES_HAPPY), [NOTE_HIGH, 17, 1]);

// Reading a tiny book.
const reading = (eyes: Pose, book: Pose): Pose =>
  pose(...head(1, eyes), [BODY, 2, 9], [SCARF, 4, 8], [FEET, 6, 14], [book, 11, 9]);
const readA = reading(EYES_DOWN, BOOK);
const readFlip = reading(EYES_DOWN, BOOK_FLIP);
const readBlink = reading(EYES_SHUT, BOOK);

// Sipping warm tea while seated.
const tea = (eyes: Pose, steam?: Layer): Pose =>
  pose(
    ...head(2, eyes),
    [SIT_BODY, 2, 10],
    [SCARF, 4, 9],
    [CUP, 13, 10],
    ...(steam ? [steam] : []),
  );
const teaLow = tea(EYES_HAPPY, [STEAM_LOW, 16, 7]);
const teaHigh = tea(EYES_HAPPY, [STEAM_HIGH, 16, 5]);
const teaSip = tea(EYES_SHUT, [STEAM_LOW, 16, 7]);

// Puffed into a round orb and napping.
const orb = (eyes: Pose, extra?: Layer): Pose =>
  pose([ORB_HEAD, 3, 4], [eyes, 7, 7], [ORB_BODY, 3, 10], ...(extra ? [extra] : []));
const orbAwake = orb(EYES);
const orbSleep = orb(EYES_SHUT);
const orbSmallZ = orb(EYES_SHUT, [Z_SMALL, 17, 5]);
const orbBigZ = orb(EYES_SHUT, [Z_BIG, 17, 1]);

export const nightOwl: Mascot = {
  id: "night-owl",
  name: "Night owl",
  columns: COLUMNS,
  rows: ROWS,
  palette: {
    f: "oklch(from var(--hk-icon-earth) 0.62 0.055 calc(h + 195))",
    e: "oklch(from var(--hk-icon-earth) 0.50 0.055 calc(h + 195))",
    d: "oklch(from var(--hk-icon-earth) 0.37 0.045 calc(h + 195))",
    c: "oklch(from var(--hk-icon-earth) 0.93 0.035 calc(h + 12))",
    b: "oklch(from var(--hk-icon-earth) 0.81 0.045 calc(h + 8))",
    g: "oklch(from var(--hk-icon-sage) 0.66 0.075 calc(h + 30))",
    h: "oklch(from var(--hk-icon-sage) 0.50 0.065 calc(h + 30))",
    o: "oklch(from var(--hk-icon-earth) 0.77 0.14 calc(h + 4))",
    a: "oklch(from var(--hk-icon-earth) 0.86 0.12 calc(h + 14))",
    k: "oklch(from var(--hk-icon-earth) 0.18 0.015 calc(h + 195))",
    w: "oklch(from var(--hk-icon-earth) 0.98 0.01 h)",
    r: "oklch(from var(--hk-icon-earth) 0.59 0.13 calc(h - 32))",
    t: "oklch(from var(--hk-icon-earth) 0.43 0.10 calc(h - 32))",
    n: "var(--hk-icon-sage)",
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
    // Stands calmly and blinks.
    {
      weight: 4,
      repeat: [1, 3],
      frames: [
        { pose: stand, ms: 1700 },
        { pose: blink, ms: 130 },
        { pose: stand, ms: 900 },
      ],
    },
    // Turns its head all the way around to look behind it.
    {
      weight: 3,
      frames: [
        { pose: stand, ms: 400 },
        { pose: lookBack, ms: 1100 },
        { pose: lookBackBlink, ms: 140 },
        { pose: lookBack, ms: 700 },
        { pose: lookUp, ms: 900 },
        { pose: stand, ms: 450 },
      ],
    },
    // Reads a tiny book, turning a page.
    {
      weight: 3,
      frames: [
        { pose: readA, ms: 1200 },
        { pose: readBlink, ms: 140 },
        { pose: readA, ms: 1000 },
        { pose: readFlip, ms: 260 },
        { pose: readA, ms: 1300 },
        { pose: readBlink, ms: 140 },
        { pose: readFlip, ms: 260 },
        { pose: readA, ms: 900 },
        { pose: stand, ms: 400 },
      ],
    },
    // Sits down for a warm cup of tea.
    {
      weight: 2,
      frames: [
        { pose: crouch, ms: 150 },
        { pose: teaLow, ms: 600 },
        { pose: teaHigh, ms: 600 },
        { pose: teaSip, ms: 550 },
        { pose: teaLow, ms: 650 },
        { pose: teaHigh, ms: 650 },
        { pose: teaSip, ms: 600 },
        { pose: crouch, ms: 150 },
        { pose: stand, ms: 400 },
      ],
    },
    // Lets out a soft hoot.
    {
      weight: 2,
      frames: [
        { pose: crouch, ms: 140 },
        { pose: hootA, ms: 420 },
        { pose: hootB, ms: 460 },
        { pose: happy, ms: 600 },
        { pose: stand, ms: 400 },
      ],
    },
    // Does a tiny flutter-hop.
    {
      weight: 2,
      repeat: [1, 2],
      frames: [
        { pose: crouch, ms: 130 },
        { pose: flutter, ms: 140, step: 1, lift: 2 },
        { pose: flutter, ms: 140, step: 1, lift: 3 },
        { pose: crouch, ms: 130, step: 1 },
      ],
    },
    // Puffs into a round orb and naps.
    {
      weight: 1,
      repeat: [4, 8],
      frames: [
        { pose: orbSleep, ms: 850 },
        { pose: orbSmallZ, ms: 700 },
        { pose: orbBigZ, ms: 1050 },
      ],
    },
  ],
  // Flutters happily and hoots when clicked.
  greet: {
    frames: [
      { pose: crouch, ms: 110 },
      { pose: flutter, ms: 120, lift: 2 },
      { pose: flutter, ms: 140, lift: 3 },
      { pose: crouch, ms: 110 },
      { pose: hootA, ms: 400 },
      { pose: hootB, ms: 440 },
      { pose: orbAwake, ms: 500 },
      { pose: happy, ms: 500 },
      { pose: stand, ms: 350 },
    ],
  },
};
