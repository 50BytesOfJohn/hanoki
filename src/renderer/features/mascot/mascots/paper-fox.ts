import { drawPose, type Layer } from "../draw";
import type { Frame, Mascot, Pose } from "../types";

// A crumpled-up draft that smoothed itself out and folded itself into a fox. Being one sheet of
// paper, it can also be a boat, a plane, a crane or a plain page, and a ball again when it's shy.
const COLUMNS = 23;
const ROWS = 15;

// l, m and d are the plum outside of the paper, light to shaded; w and b its cream inside, lit and
// in shade; k is eyes, i is handwriting, r is a heart; v and u are water; z is sleep.
const HEAD = [
  "  l      l ",
  "  dl    dl ",
  " ldd   ddl ",
  " lddllldddl",
  " lllllllllm",
  "mllllllllll",
  " mwllllllww",
  "  wwwwwwww ",
];
const EYES = ["k  k", "k  k"];
const EYES_SHUT = ["kk kk"];
const EYES_HAPPY = [" k    k ", "k k  k k"];

const TAIL = [
  "ww     ",
  "bwww   ",
  "bwwwm  ",
  "bbwmmm ",
  " bmmmm ",
  " dmmmmm",
  "  dmmmm",
  "   dmmm",
  "    ddm",
];
const TAIL_UP = [
  "  ww   ",
  " bwww  ",
  " bwwm  ",
  " bbmmm ",
  "  mmmm ",
  "  dmmmm",
  "  dmmmm",
  "   dmmm",
  "    ddm",
];
const BODY = [" llllmwwwwb", "mllllmmwwwb", "mlllllmwwb ", "dmmmdddddd "];
const LEGS = ["ddm   ddm", "dd    dd "];
const LEGS_APART = [" ddm   ddm ", "dd       dd"];
const LEGS_TOGETHER = ["ddm ddm", " dd dd ", " dd dd "];

const CURLED = [
  "    mmmmm        ",
  "  mmllllmm       ",
  " mmlllllllm      ",
  " mlllllllll      ",
  "mmllllllllm      ",
  "dmmlllllmmwwwww  ",
  " dmmmmmmmmmwwwwwb",
  "  ddddddddddbbbb ",
];

// Halfway between any two shapes.
const FOLDING = [
  "      w     ",
  "    wwwl    ",
  "  wwwwbll   ",
  " bwwwbblll  ",
  "bwwwbmmllll ",
  "bbwbmmmmllll",
  " bbmmmmdlll ",
  "   mmmddl   ",
  "     dd     ",
];

const PAGE = [
  "mwwwwwwwwb  ",
  "mwwwwwwwwbb ",
  "mwwwwwwwwwwb",
  "mwwwwwwwwwwb",
  "mwwwwwwwwwwb",
  "mwwwwwwwwwwb",
  "mwwwwwwwwwwb",
  "mwwwwwwwwwwb",
  "mwwwwwwwwwwb",
  "mwwwwwwwwwwb",
  "mwwwwwwwwwwb",
  "mwwwwwwwwwwb",
  "mbbbbbbbbbbb",
];
const PAGE_FEET = ["dd   dd"];
const LINE_1 = ["iii ii"];
const LINE_2 = ["ii iiii"];
const LINE_3 = ["iiii"];
const CROSSED_OUT = ["kkkkkk"];
const HEART = ["rr rr", "rrrrr", " rrr ", "  r  "];

const BOAT = [
  "         wl          ",
  "        wwll         ",
  "       wwwlll        ",
  "      wwwbllll       ",
  "ww   wwwbbmllll    ww",
  "mwwwwwwbbbmmllllwwwwl",
  " mmwwwwwwwwwwwwwwwll ",
  "  mmmwwwwwwwwwwwlll  ",
  "   mmmmmlllllllll    ",
  "    mmmmllllllll     ",
];
const WAVES = ["  vv    vvv    vv    ", "vvuuvvvvuuuvvvvuuvvvv"];
const WAVES_ROLLING = ["vv    vv    vvv   vv ", "uuvvvvuuvvvvuuuvvvuuv"];

const PLANE = [
  "ww                   ",
  "mwwwww               ",
  " mlwwwwwww           ",
  "  mllwwwwwwwwww      ",
  "   mlllwwwwwwwwwwww  ",
  "   dmmmmmmmmmmwwwwwww",
  "    dmmmmmmmm        ",
  "    dmmmm            ",
  "    dm               ",
];
const DASHES = ["bb bb"];

const CRANE = [
  "                ww   ",
  "               wwwwbb",
  "               ww    ",
  "               ww    ",
  "              www    ",
  "m            wwm     ",
  "mmm    lllllwwwm     ",
  " mmmmlllllllwwm      ",
  "   mmmllllllmm       ",
  "     dmmmmmd         ",
  "       ddd           ",
];
const WINGS_UP = [
  "ww       ",
  "bwww     ",
  " bwwww   ",
  " bbwwwww ",
  "  bbwwwww",
  "   bbwwww",
  "    bbwww",
  "      bbb",
];
const WINGS_DOWN = ["wwwwwwww", "bwwwwwww", " bwwwwww", " bbwwww ", "  bbww  ", "   bb   "];

const BALL = [
  "    wwlll   ",
  "  bwwwllwww ",
  " bbwwwwlwwwl",
  "bbwwmmwwwbll",
  "mmmmwwwwbbml",
  "mlllmwwwwwmm",
  "mllllmwwwwwm",
  "dmlllmmwwbb ",
  " ddmmmmbbb  ",
  "   dddmm    ",
];
const BALL_TURNED = [
  "    mmmww   ",
  "  mmllmwwwb ",
  " mllllmwwwbb",
  "mlllmmwwwwwb",
  "mmmwwwwmwwww",
  "bwwwwwmmmwwl",
  "bbwwwmlllmll",
  " bwwbmllllmd",
  "  bbbmmlmdd ",
  "    mmddd   ",
];

const Z_SMALL = ["z"];
const Z_BIG = ["zzzz", "  z ", " z  ", "zzzz"];

const pose = (...layers: Layer[]) => drawPose(COLUMNS, ROWS, ...layers);

/** The whole fox but its legs, `top` rows down. */
const fox = (top: number, eyes: Layer = [EYES, 5, 4], tail: Pose = TAIL): Layer[] => {
  const [drawing, column, row] = eyes;
  return [
    [tail, 0, top + 3],
    [BODY, 6, top + 8],
    [HEAD, 11, top],
    [drawing, 11 + column, top + row],
  ];
};
const shut: Layer = [EYES_SHUT, 4, 5];
const happyEyes: Layer = [EYES_HAPPY, 2, 5];
const legs: Layer = [LEGS, 7, 13];

const stand = pose(...fox(1), legs);
const blink = pose(...fox(1, shut), legs);
const swish = pose(...fox(1, undefined, TAIL_UP), legs);
const happy = pose(...fox(1, happyEyes), legs);
const happySwish = pose(...fox(1, happyEyes, TAIL_UP), legs);
const lookBack = pose(...fox(1, [EYES, 2, 4]), legs);

const stride = pose(...fox(1), [LEGS_APART, 6, 13]);
const pass = pose(...fox(0, undefined, TAIL_UP), [LEGS_TOGETHER, 8, 12]);
const crouch = pose(...fox(2), legs);
const leap = pose(...fox(0, happyEyes, TAIL_UP), [LEGS_APART, 6, 12]);

const asleep: Layer[] = [
  [CURLED, 0, 7],
  [HEAD, 9, 6],
  [EYES_SHUT, 13, 11],
];
const sleepIn = pose(...asleep);
const sleepSmallZ = pose(...asleep, [Z_SMALL, 16, 4]);
const sleepBigZ = pose(...asleep, [Z_BIG, 16, 0]);

const folding = pose([FOLDING, 5, 6]);

const page = (eyes: Layer, ...writing: Layer[]) =>
  pose([PAGE, 5, 1], eyes, ...writing, [PAGE_FEET, 7, 14]);
const pageEyes: Layer = [EYES, 9, 3];
const pageEyesDown: Layer = [EYES, 9, 4];
const pageEyesShut: Layer = [EYES_SHUT, 8, 4];
const line1: Layer = [LINE_1, 7, 7];
const line2: Layer = [LINE_2, 7, 9];
const line3: Layer = [LINE_3, 7, 11];
const blank = page(pageEyes);
const writing1 = page(pageEyesDown, line1);
const writing2 = page(pageEyesDown, line1, line2);
const writing3 = page(pageEyesDown, line1, line2, line3);
const written = page(pageEyes, line1, line2, line3);
const writtenBlink = page(pageEyesShut, line1, line2, line3);
const crossedOut = page(pageEyesDown, line1, line2, [CROSSED_OUT, 7, 11]);
const heart = page([EYES_HAPPY, 7, 3], [HEART, 8, 7]);

const boat = (top: number, waves: Pose, eyes: Layer = [["k  k"], 13, 7]): Pose => {
  const [drawing, column, row] = eyes;
  return pose([BOAT, 1, top], [drawing, column, top + row], [waves, 1, 13]);
};
const boatHigh = boat(3, WAVES);
const boatLow = boat(4, WAVES_ROLLING);
const boatBlink = boat(3, WAVES, [["kk kk"], 12, 7]);

const plane = pose([PLANE, 1, 5], [["k  k"], 10, 9]);
const planeFast = pose([PLANE, 2, 5], [["k  k"], 11, 9], [DASHES, 0, 11]);

const craneUp = pose([CRANE, 1, 4], [WINGS_UP, 3, 3], [["k"], 18, 5]);
const craneDown = pose([CRANE, 1, 3], [WINGS_DOWN, 4, 9], [["k"], 18, 4]);

const ball = pose([BALL, 5, 5]);
const ballTurned = pose([BALL_TURNED, 5, 5]);
const ballPeek = pose([BALL, 5, 5], [EYES, 10, 9]);
const ballPeekBack = pose([BALL, 5, 5], [EYES, 8, 9]);
const ballBlink = pose([BALL, 5, 5], [EYES_SHUT, 9, 10]);

/** From one shape to the next, by way of a half-folded sheet. */
const refold: Frame[] = [
  { pose: crouch, ms: 130 },
  { pose: folding, ms: 150 },
];
const foldBack: Frame[] = [
  { pose: folding, ms: 150 },
  { pose: crouch, ms: 130 },
  { pose: stand, ms: 500 },
];

export const paperFox: Mascot = {
  id: "paper-fox",
  name: "Paper fox",
  columns: COLUMNS,
  rows: ROWS,
  palette: {
    l: "oklch(from var(--hk-icon-earth) 0.75 0.1 calc(h - 105))",
    m: "oklch(from var(--hk-icon-earth) 0.56 0.12 calc(h - 95))",
    d: "oklch(from var(--hk-icon-earth) 0.4 0.09 calc(h - 92))",
    w: "oklch(from var(--hk-icon-earth) 0.93 0.045 calc(h + 13))",
    b: "oklch(from var(--hk-icon-earth) 0.79 0.055 calc(h + 5))",
    k: "oklch(from var(--hk-icon-earth) 0.2 0.03 calc(h - 92))",
    i: "oklch(from var(--hk-icon-earth) 0.66 0.05 calc(h - 95))",
    r: "oklch(from var(--hk-icon-earth) 0.62 0.15 calc(h - 50))",
    v: "oklch(from var(--hk-icon-earth) 0.72 0.07 calc(h + 165))",
    u: "oklch(from var(--hk-icon-earth) 0.58 0.08 calc(h + 170))",
    z: "var(--hk-muted)",
  },
  still: stand,
  walk: {
    frames: [
      { pose: stride, ms: 160, step: 1 },
      { pose: pass, ms: 160, step: 1 },
    ],
  },
  acts: [
    // Stands, blinks and swishes its tail.
    {
      weight: 4,
      repeat: [1, 3],
      frames: [
        { pose: stand, ms: 1500 },
        { pose: blink, ms: 130 },
        { pose: stand, ms: 700 },
        { pose: swish, ms: 220 },
        { pose: stand, ms: 220 },
        { pose: swish, ms: 220 },
      ],
    },
    // Looks around.
    {
      weight: 2,
      frames: [
        { pose: stand, ms: 400 },
        { pose: lookBack, ms: 1100 },
        { pose: blink, ms: 130 },
        { pose: stand, ms: 900 },
        { pose: swish, ms: 220 },
        { pose: stand, ms: 400 },
      ],
    },
    // Unfolds into a page and writes on itself, crossing out the last line and trying again.
    {
      weight: 3,
      frames: [
        ...refold,
        { pose: blank, ms: 900 },
        { pose: writing1, ms: 500 },
        { pose: writing2, ms: 500 },
        { pose: writing3, ms: 900 },
        { pose: crossedOut, ms: 900 },
        { pose: writing2, ms: 700 },
        { pose: writing3, ms: 600 },
        { pose: written, ms: 1100 },
        { pose: writtenBlink, ms: 140 },
        { pose: written, ms: 900 },
        ...foldBack,
      ],
    },
    // Sails off as a paper boat.
    {
      weight: 2,
      frames: [
        ...refold,
        ...[1, 2, 3, 4].flatMap(() => [
          { pose: boatHigh, ms: 380, step: 1 },
          { pose: boatLow, ms: 380, step: 1 },
        ]),
        { pose: boatBlink, ms: 150 },
        { pose: boatLow, ms: 380, step: 1 },
        { pose: boatHigh, ms: 380, step: 1 },
        ...foldBack,
      ],
    },
    // Glides a little way as a paper plane.
    {
      weight: 2,
      frames: [
        ...refold,
        { pose: plane, ms: 350 },
        { pose: planeFast, ms: 90, step: 2, lift: 1 },
        { pose: planeFast, ms: 90, step: 3, lift: 2 },
        ...[1, 2, 3, 4].map(() => ({ pose: planeFast, ms: 100, step: 3, lift: 3 })),
        { pose: plane, ms: 110, step: 3, lift: 2 },
        { pose: plane, ms: 120, step: 2, lift: 1 },
        { pose: plane, ms: 450, step: 1 },
        ...foldBack,
      ],
    },
    // Flaps about as a paper crane.
    {
      weight: 2,
      frames: [
        ...refold,
        { pose: craneUp, ms: 500 },
        ...[1, 2, 3, 4].flatMap(() => [
          { pose: craneDown, ms: 170, lift: 2 },
          { pose: craneUp, ms: 190, lift: 1 },
        ]),
        { pose: craneUp, ms: 600 },
        ...foldBack,
      ],
    },
    // Loses its nerve, rolls away as a crumpled ball, and thinks better of it.
    {
      weight: 2,
      frames: [
        { pose: lookBack, ms: 500 },
        ...refold,
        { pose: ball, ms: 500 },
        ...[1, 2, 3].flatMap(() => [
          { pose: ballTurned, ms: 130, step: 2 },
          { pose: ball, ms: 130, step: 2 },
        ]),
        { pose: ball, ms: 1600 },
        { pose: ballPeek, ms: 800 },
        { pose: ballBlink, ms: 140 },
        { pose: ballPeekBack, ms: 800 },
        { pose: ballPeek, ms: 500 },
        ...foldBack,
      ],
    },
    // Naps.
    {
      weight: 1,
      repeat: [4, 8],
      frames: [
        { pose: sleepIn, ms: 900 },
        { pose: sleepSmallZ, ms: 700 },
        { pose: sleepBigZ, ms: 1100 },
      ],
    },
  ],
  // Jumps for joy, then unfolds to show what's written inside: a heart.
  greet: {
    frames: [
      { pose: crouch, ms: 100 },
      { pose: leap, ms: 100, lift: 2 },
      { pose: leap, ms: 130, lift: 3 },
      { pose: crouch, ms: 110 },
      { pose: folding, ms: 150 },
      { pose: heart, ms: 1700 },
      { pose: folding, ms: 150 },
      { pose: happy, ms: 260 },
      { pose: happySwish, ms: 220 },
      { pose: happy, ms: 220 },
      { pose: happySwish, ms: 220 },
      { pose: stand, ms: 400 },
    ],
  },
};
