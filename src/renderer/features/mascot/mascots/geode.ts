import { drawPose, type Layer } from "../draw";
import type { Frame, Mascot, Pose } from "../types";

// A grumpy boulder that would like to be taken for a plain rock. It's a geode: whenever it yawns,
// sings or is pleased to see you, its lid swings open on a cave full of crystals.
const COLUMNS = 24;
const ROWS = 16;

// l, m and d are stone, lit to shaded; k is eyes and cracks, w the whites of the eyes, c the dark
// of the cave; u, v and p are crystal, deep to pale, and t its glint; g is a sprout, f and y its
// flower; z is sleep.
const LID = [
  "      mmll        ",
  "    mmmlllmm      ",
  "   mmmllmmmmmm    ",
  "  mmmmmmmmmllmm   ",
  " mllmmmmmmmmmmmm  ",
  "mlllmmmmmmmmmmmmm ",
  "mllmmmmmmmmmmmmmm ",
  "mmddmmmmmmmmmmmmmm",
];
const JAW = [
  "mdddmmmmmmmmmmmmmm",
  "ddddmmmmmmmmmmmmm ",
  "ddddddmmmmmmmmmmd ",
  " ddddddddmmdddddd ",
];
const CRACK = ["kk  kkk  kkkk", "  kk   kk    "];
const GLOW = ["mdduvtvvupvvtvupv "];

const OPEN = [
  "      mmllmm      ",
  "    mmmlllmmmmm   ",
  "   mmmllmmmmllmm  ",
  "  mmmmmmmmmmmmmmm ",
  "  mmmmmmmmmmmmmmmm",
  " mllmmmmmmmmmmmmmm",
  "mlllmmmmmmmmvptvvp",
  "mllmmmmvptvvupcvp ",
  "mlmmuptcvpcucvc v ",
  "mmdducvcccccccc   ",
  "mdddcccccctcccct  ",
  "ddddutccvcpvcvpv t",
  "ddddvpvvpvvpvupvvp",
  " ddddddmmmmmmmmmm ",
];
/** The same cave with the light moved on. */
const TWINKLE = [
  "            tvvptv",
  "       tvvpuvctv  ",
  "    uvpcpvcucpc p ",
  "    ucpcccccccc   ",
  "    cctcccccctcc  ",
  "    upccpctvcpvp v",
  "    pvvtvvptvuvvtv",
];

const EYES = ["kkk  kkk", " wk   wk"];
const EYES_BACK = ["kkk  kkk", " kw   kw"];
const EYES_WIDE = ["ww   ww ", "wk   wk "];
const EYES_SHUT = ["kkk  kkk"];
const EYES_HAPPY = [" k    k ", "k k  k k"];
const ONE_EYE = ["     kkk", "kkk   wk"];

const FEET = ["llll    llll", "dddd    dddd"];
const FOOT_DOWN = ["dddd", "llll", "dddd"];
const FOOT_UP = [" lll", "llld"];

const BALL = [
  "    mmllm    ",
  "  mmmllllmm  ",
  " mmmmmllmmmm ",
  " mmmmmmmmmmm ",
  "mmmmmmkkkmkkk",
  "mmmmmmmwkmmwk",
  "dmmmmmmmmmmmm",
  "ddmmkkmmkkmmm",
  "dddmmmkkmmkkm",
  " dddmmmmmmmm ",
  " dddddmmmmdd ",
  "  ddddddddd  ",
  "    ddddd    ",
];

const GEM = [" t ", "vpv", "uvu"];
const GEM_GLINT = [" p ", "ptv", "uvv"];
const SPARK = [" t ", "t t", " t "];
const SPARK_SMALL = ["p"];
const NOTE = [" vv", " v ", "vv "];
const NOTE_TEAL = [" tt", " t ", "tt "];
const SPROUT = [" g", "g "];
const BUD = [" f ", "gg ", " gg", " g "];
const FLOWER = [" f ", "fyf", " f ", " g "];
const Z_SMALL = ["z"];
const Z_BIG = ["zzzz", "  z ", " z  ", "zzzz"];

const pose = (...layers: Layer[]) => drawPose(COLUMNS, ROWS, ...layers);

const feet: Layer = [FEET, 5, 14];

/** The rock with its lid down, `top` rows from the top, without feet. */
const rock = (top: number, eyes: Pose = EYES): Layer[] => [
  [LID, 2, top],
  [JAW, 2, top + 8],
  [CRACK, 7, top + 8],
  [eyes, 10, top + 4],
];
/** The lid lifted a crack, with the light getting out. */
const ajar = (eyes: Pose = EYES): Layer[] => [
  [LID, 2, 1],
  [GLOW, 2, 9],
  [JAW, 2, 10],
  [eyes, 10, 5],
  feet,
];
const open = (eyes: Pose = EYES): Layer[] => [[OPEN, 2, 0], [eyes, 10, 2], feet];
const twinkling = (eyes: Pose = EYES): Layer[] => [...open(eyes), [TWINKLE, 2, 6]];

const stand = pose(...rock(2), feet);
const blink = pose(...rock(2, EYES_SHUT), feet);
const lookBack = pose(...rock(2, EYES_BACK), feet);
const wide = pose(...rock(2, EYES_WIDE), feet);
const happy = pose(...rock(2, EYES_HAPPY), feet);
const squash = pose(...rock(3), feet);
const squashHappy = pose(...rock(3, EYES_HAPPY), feet);

const stepFront = pose(...rock(1), [FOOT_DOWN, 5, 13], [FOOT_UP, 14, 13]);
const stepBack = pose(...rock(1), [FOOT_UP, 5, 13], [FOOT_DOWN, 13, 13]);

const crackOpen = pose(...ajar());
const crackOpenShut = pose(...ajar(EYES_SHUT));
const yawn = pose(...open(EYES_SHUT));
const yawnTwinkle = pose(...twinkling(EYES_SHUT));

const spit1 = pose(...open(EYES_SHUT), [GEM, 19, 7]);
const spit2 = pose(...open(), [GEM, 21, 10]);
const gemDown: Layer = [GEM, 21, 13];
const gemGlint: Layer = [GEM_GLINT, 21, 13];
const admire = pose(...rock(2), feet, gemDown);
const admireGlint = pose(...rock(2, EYES_WIDE), feet, gemGlint);
const admireHappy = pose(...rock(2, EYES_HAPPY), feet, gemDown);
const guard = pose(...rock(2, EYES_BACK), feet, gemDown);
const scoop1 = pose(...open(), gemDown);
const scoop2 = pose(...open(), [GEM, 19, 9]);

// Feet in, eyes shut: nobody here but us rocks.
const plain = pose(...rock(4, EYES_SHUT));
const plainSmallZ = pose(...rock(4, EYES_SHUT), [Z_SMALL, 17, 4]);
const plainBigZ = pose(...rock(4, EYES_SHUT), [Z_BIG, 18, 0]);
const sprouting = pose(...rock(4, EYES_SHUT), [SPROUT, 10, 2]);
const budding = pose(...rock(4, EYES_SHUT), [BUD, 9, 0]);
const flowering = pose(...rock(4, EYES_SHUT), [FLOWER, 9, 0]);
const peeking = pose(...rock(4, ONE_EYE), [FLOWER, 9, 0]);
const flowerHappy = pose(...rock(4, EYES_HAPPY), [FLOWER, 9, 0]);

const singLow = pose(...ajar(EYES_SHUT), [NOTE, 20, 6]);
const singHigh = pose(...open(EYES_HAPPY), [NOTE, 21, 2], [SPARK_SMALL, 21, 8]);
const singLowTeal = pose(...ajar(EYES_SHUT), [NOTE_TEAL, 20, 5]);
const singHighTeal = pose(...twinkling(EYES_HAPPY), [NOTE_TEAL, 21, 1], [SPARK_SMALL, 22, 7]);

const beam = pose(...open(EYES_HAPPY), [SPARK, 21, 1], [SPARK_SMALL, 22, 8], [SPARK_SMALL, 1, 3]);
const beamTwinkle = pose(
  ...twinkling(EYES_HAPPY),
  [SPARK, 21, 6],
  [SPARK_SMALL, 21, 2],
  [SPARK_SMALL, 2, 1],
);

/** A quarter turn clockwise, for a square drawing. */
const turn = (drawing: Pose): Pose =>
  drawing.map((_, y) =>
    drawing
      .map((line) => line[y])
      .reverse()
      .join(""),
  );
const ball = (drawing: Pose) => pose([drawing, 5, 3]);
const quarter = turn(BALL);
const half = turn(quarter);
const threeQuarters = turn(half);
const rolling: Frame[] = [BALL, quarter, half, threeQuarters].map((drawing) => ({
  pose: ball(drawing),
  ms: 120,
  step: 3,
}));

export const geode: Mascot = {
  id: "geode",
  name: "Geode",
  columns: COLUMNS,
  rows: ROWS,
  palette: {
    l: "oklch(from var(--hk-icon-earth) 0.71 0.025 calc(h + 220))",
    m: "oklch(from var(--hk-icon-earth) 0.56 0.03 calc(h + 220))",
    d: "oklch(from var(--hk-icon-earth) 0.44 0.035 calc(h + 225))",
    k: "oklch(from var(--hk-icon-earth) 0.2 0.04 calc(h + 235))",
    w: "oklch(from var(--hk-icon-earth) 0.96 0.015 h)",
    c: "oklch(from var(--hk-icon-earth) 0.25 0.08 calc(h + 235))",
    u: "oklch(from var(--hk-icon-earth) 0.48 0.2 calc(h + 230))",
    v: "oklch(from var(--hk-icon-earth) 0.63 0.22 calc(h + 240))",
    p: "oklch(from var(--hk-icon-earth) 0.8 0.13 calc(h + 247))",
    t: "oklch(from var(--hk-icon-earth) 0.84 0.12 calc(h + 125))",
    g: "oklch(from var(--hk-icon-earth) 0.62 0.13 calc(h + 75))",
    f: "oklch(from var(--hk-icon-earth) 0.74 0.14 calc(h - 65))",
    y: "oklch(from var(--hk-icon-earth) 0.85 0.14 calc(h + 25))",
    z: "var(--hk-muted)",
  },
  still: stand,
  walk: {
    frames: [
      { pose: stepFront, ms: 190, step: 1 },
      { pose: stand, ms: 150, step: 1 },
      { pose: stepBack, ms: 190, step: 1 },
      { pose: stand, ms: 150, step: 1 },
    ],
  },
  acts: [
    // Stands there, unimpressed.
    {
      weight: 4,
      repeat: [1, 2],
      frames: [
        { pose: stand, ms: 1800 },
        { pose: blink, ms: 160 },
        { pose: stand, ms: 900 },
        { pose: lookBack, ms: 900 },
        { pose: blink, ms: 160 },
      ],
    },
    // Yawns, and gives itself away.
    {
      weight: 3,
      frames: [
        { pose: blink, ms: 500 },
        { pose: crackOpenShut, ms: 260 },
        { pose: yawn, ms: 420 },
        { pose: yawnTwinkle, ms: 420 },
        { pose: yawn, ms: 420 },
        { pose: yawnTwinkle, ms: 420 },
        { pose: crackOpenShut, ms: 200 },
        { pose: squash, ms: 140 },
        { pose: lookBack, ms: 800 },
        { pose: stand, ms: 700 },
      ],
    },
    // Spits out a gem, admires it, checks that nobody saw, and eats it again.
    {
      weight: 3,
      frames: [
        { pose: squash, ms: 260 },
        { pose: crackOpen, ms: 160 },
        { pose: spit1, ms: 110 },
        { pose: spit2, ms: 110 },
        { pose: admire, ms: 700 },
        { pose: admireGlint, ms: 260 },
        { pose: admire, ms: 260 },
        { pose: admireGlint, ms: 260 },
        { pose: admireHappy, ms: 900 },
        { pose: guard, ms: 1000 },
        { pose: admire, ms: 400 },
        { pose: scoop1, ms: 260 },
        { pose: scoop2, ms: 130 },
        { pose: crackOpen, ms: 130 },
        { pose: squashHappy, ms: 180 },
        { pose: happy, ms: 180 },
        { pose: squashHappy, ms: 180 },
        { pose: happy, ms: 700 },
      ],
    },
    // Plays a plain rock for so long that a flower grows on it.
    {
      weight: 2,
      frames: [
        { pose: lookBack, ms: 600 },
        { pose: squash, ms: 160 },
        { pose: plain, ms: 1200 },
        ...[1, 2, 3].flatMap(() => [
          { pose: plainSmallZ, ms: 700 },
          { pose: plainBigZ, ms: 1000 },
          { pose: plain, ms: 700 },
        ]),
        { pose: sprouting, ms: 1300 },
        { pose: budding, ms: 1300 },
        { pose: flowering, ms: 1800 },
        { pose: peeking, ms: 1100 },
        { pose: flowerHappy, ms: 1500 },
        { pose: squash, ms: 160 },
        { pose: stand, ms: 600 },
      ],
    },
    // Tucks itself in and rolls.
    {
      weight: 2,
      frames: [
        { pose: squash, ms: 260 },
        ...rolling,
        ...rolling,
        { pose: ball(BALL), ms: 260 },
        { pose: squash, ms: 140 },
        { pose: wide, ms: 600 },
        { pose: blink, ms: 160 },
        { pose: stand, ms: 500 },
      ],
    },
    // Sings, badly and with great feeling.
    {
      weight: 2,
      repeat: [2, 3],
      frames: [
        { pose: singLow, ms: 320 },
        { pose: singHigh, ms: 420 },
        { pose: singLowTeal, ms: 320 },
        { pose: singHighTeal, ms: 420 },
      ],
    },
  ],
  // Forgets to be grumpy: jumps, and throws itself open to show off every crystal it has.
  greet: {
    frames: [
      { pose: wide, ms: 220 },
      { pose: squashHappy, ms: 110 },
      { pose: happy, ms: 110, lift: 1 },
      { pose: happy, ms: 130, lift: 2 },
      { pose: squashHappy, ms: 120 },
      { pose: crackOpen, ms: 130 },
      ...[1, 2, 3].flatMap(() => [
        { pose: beam, ms: 260 },
        { pose: beamTwinkle, ms: 260 },
      ]),
      { pose: crackOpen, ms: 150 },
      { pose: happy, ms: 700 },
      { pose: stand, ms: 400 },
    ],
  },
};
