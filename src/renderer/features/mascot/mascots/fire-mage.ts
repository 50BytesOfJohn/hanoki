import { drawPose, type Layer } from "../draw";
import type { Mascot, Pose } from "../types";

// An elf with a copper ponytail, a smirk, and a flame she doesn't always control.
const COLUMNS = 23;
const ROWS = 15;

// h and i are hair, light and shaded; s is skin, r its blush; k lashes, mouth and soot; v her eyes;
// t, g and d the tunic, collar and belt; b boots; o and y fire; p a marshmallow; z smoke.
const HEAD = [
  "    hhhhhh   ",
  "  ihhwwhhhh  ",
  "  ihwhhhhhhh ",
  "   hhhhhhhhh ",
  "  hhshhhshhh ",
  "sssssssssssss",
  "  sssssssss  ",
  "  sssssssss  ",
  "  rsssssssr  ",
];
const PONYTAIL = [" hhh", "hhhh", "hhi ", "hhi ", "ih  ", "hi  ", "i   "];
const PONYTAIL_SWAYING = [" hhh", "hhhh", "hhhi", "ihh ", " hi ", " ih ", "  i "];
const PONYTAIL_SINGED = [" hhh", "hhhh", "ihi ", "kik ", " k  "];

const EYES = ["kk   kk", "wv   wv", "vv   vv"];
const EYES_BACK = ["kk   kk", "vw   vw", "vv   vv"];
const EYES_ROLLED = ["kk   kk", "vv   vv", "ww   ww"];
const EYES_WIDE = ["ww   ww", "wk   wk", "ww   ww"];
const EYES_SHUT = ["       ", "kk   kk"];
const SMIRK = ["     kk"];
const GASP = ["   k"];
const SOOT = ["k       k", " k     k "];

const BODY = [" ttgggtt ", "sttttttts", " ddddddd "];
const ARM_OUT = ["  s", "tts"];
const LAP = [" ttgggtt   ", "sttttttttss", " dddttttbbb"];
const LEGS = ["tt   tt", "bb   bb"];
const LEGS_APART = ["tt     tt", "bb     bbb"];
const LEGS_TOGETHER = ["tt tt", "bb bb"];
const LEGS_BENT = ["bb   bb"];

const FLAME = [" o ", "oyo", "oyo"];
const FLAME_LEFT = ["o  ", "oyo", "oyo"];
const FLAME_RIGHT = ["  o", "oyo", "oyo"];
const FLAME_BIG = ["  o  ", " oo  ", " oyoo", "ooyyo", "oyyyo", " oyo "];
const BLAST = ["o  o  o", " ooyoo ", "ooyyyoo", "oyywyyo", "ooyyyoo", " ooyoo ", "o  o  o"];
const SPARK = ["o"];
const FIREBALL = ["oy", "oo"];
const SMOKE = ["z ", " z", "z "];
const SMOKE_HIGH = [" z", "z "];
const STICK = ["iii"];
const MARSHMALLOW = ["pp", "pp"];
const MARSHMALLOW_BURNT = ["ib", "bi"];
const Z = ["zzz", " z ", "zzz"];

const pose = (...layers: Layer[]) => drawPose(COLUMNS, ROWS, ...layers);

/** Head, hair and face, `top` rows down. She starts in the third column. */
const head = (
  top: number,
  eyes: Pose = EYES,
  hair: Pose = PONYTAIL,
  mouth: Pose = SMIRK,
): Layer[] => [
  [HEAD, 5, top],
  [hair, 3, top + 1],
  [eyes, 8, top + 5],
  [mouth, 8, top + 8],
];
const body = (top: number): Layer => [BODY, 7, top + 9];
const armOut = (top: number): Layer => [ARM_OUT, 15, top + 9];
const legs: Layer = [LEGS, 8, 13];
/** Standing with her hand out, for whatever fire is in it. */
const standing = (eyes?: Pose, hair?: Pose, mouth?: Pose): Layer[] => [
  ...head(1, eyes, hair, mouth),
  body(1),
  armOut(1),
  legs,
];
const flame = (drawing: Pose, top = 1): Layer => [drawing, 17, top + 6];

const stand = pose(...standing(), flame(FLAME));
const standLeft = pose(...standing(), flame(FLAME_LEFT));
const standRight = pose(...standing(), flame(FLAME_RIGHT));
const blink = pose(...standing(EYES_SHUT), flame(FLAME));
const lookBack = pose(...standing(EYES_BACK), flame(FLAME_LEFT));
const toss = pose(...standing(EYES_SHUT, PONYTAIL_SWAYING), flame(FLAME_RIGHT));
const eyeRoll = pose(...standing(EYES_ROLLED), flame(FLAME));
const eyeRollFlicker = pose(...standing(EYES_ROLLED), flame(FLAME_LEFT));

const stride = pose(
  ...head(1, EYES, PONYTAIL_SWAYING),
  body(1),
  armOut(1),
  [LEGS_APART, 7, 13],
  flame(FLAME_LEFT),
);
const pass = pose(
  ...head(0),
  body(0),
  armOut(0),
  [LEGS_TOGETHER, 9, 13],
  [LEGS_TOGETHER, 9, 12],
  flame(FLAME, 0),
);
const crouch = pose(...head(2), body(2), armOut(2), [LEGS_BENT, 8, 14], flame(FLAME, 2));
const jump = pose(
  ...head(1, EYES, PONYTAIL_SWAYING),
  body(1),
  armOut(1),
  [LEGS_TOGETHER, 9, 13],
  flame(FLAME_RIGHT),
);

/** Two fireballs in the air, at these rows. */
const juggle = (first: number, second: number, eyes?: Pose) =>
  pose(...standing(eyes), [FIREBALL, 17, first], [FIREBALL, 20, second]);
const juggleA = juggle(7, 1);
const juggleB = juggle(4, 4);
const juggleC = juggle(1, 7);

const flare = pose(...standing(), [FLAME_BIG, 16, 4]);
const flareWatched = pose(
  ...standing(EYES_WIDE, PONYTAIL, GASP),
  [FLAME_BIG, 16, 3],
  [SPARK, 22, 1],
);
const blast = pose(...standing(EYES_WIDE, PONYTAIL_SWAYING, GASP), [BLAST, 15, 2]);
const singed = pose(...standing(EYES_WIDE, PONYTAIL_SINGED, GASP), [SOOT, 7, 8], [SMOKE, 18, 6]);
const singedBlink = pose(
  ...standing(EYES_SHUT, PONYTAIL_SINGED, GASP),
  [SOOT, 7, 8],
  [SMOKE_HIGH, 18, 3],
);
const singedEyeRoll = pose(...standing(EYES_ROLLED, PONYTAIL_SINGED), [SOOT, 7, 8]);

const sitting = (eyes?: Pose, mouth?: Pose): Layer[] => [
  ...head(3, eyes, PONYTAIL, mouth),
  [LAP, 7, 12],
];
const campfire = (drawing: Pose): Layer => [drawing, 20, 12];
const toast = (drawing: Pose, fire: Pose, eyes?: Pose, mouth?: Pose) =>
  pose(...sitting(eyes, mouth), campfire(fire), [STICK, 17, 11], [drawing, 20, 10]);
const toastLeft = toast(MARSHMALLOW, FLAME_LEFT);
const toastRight = toast(MARSHMALLOW, FLAME_RIGHT);
const toastBlink = toast(MARSHMALLOW, FLAME, EYES_SHUT);
const burnt = toast(MARSHMALLOW_BURNT, FLAME, EYES_WIDE, GASP);
const burntEyeRoll = toast(MARSHMALLOW_BURNT, FLAME_LEFT, EYES_ROLLED);

const asleep = pose(...sitting(EYES_SHUT), campfire(FLAME_LEFT));
const asleepSpark = pose(...sitting(EYES_SHUT), campfire(FLAME_RIGHT), [["z"], 19, 7]);
const asleepZ = pose(...sitting(EYES_SHUT), campfire(FLAME), [Z, 20, 2]);

export const fireMage: Mascot = {
  id: "fire-mage",
  name: "Fire mage",
  columns: COLUMNS,
  rows: ROWS,
  palette: {
    h: "oklch(from var(--hk-icon-earth) 0.69 0.155 calc(h - 13))",
    i: "oklch(from var(--hk-icon-earth) 0.52 0.13 calc(h - 16))",
    w: "oklch(from var(--hk-icon-earth) 0.98 0.015 h)",
    s: "oklch(from var(--hk-icon-earth) 0.91 0.045 h)",
    r: "oklch(from var(--hk-icon-earth) 0.79 0.09 calc(h - 25))",
    k: "oklch(from var(--hk-icon-earth) 0.2 0.015 h)",
    v: "oklch(from var(--hk-icon-earth) 0.67 0.14 calc(h + 15))",
    t: "oklch(from var(--hk-icon-earth) 0.42 0.07 calc(h - 45))",
    g: "oklch(from var(--hk-icon-earth) 0.82 0.11 calc(h + 22))",
    d: "oklch(from var(--hk-icon-earth) 0.82 0.11 calc(h + 22))",
    b: "oklch(from var(--hk-icon-earth) 0.36 0.05 calc(h - 45))",
    o: "oklch(from var(--hk-icon-earth) 0.77 0.17 calc(h - 1))",
    y: "oklch(from var(--hk-icon-earth) 0.92 0.12 calc(h + 28))",
    p: "var(--hk-ink)",
    z: "var(--hk-muted)",
  },
  still: stand,
  walk: {
    frames: [
      { pose: stride, ms: 150, step: 1 },
      { pose: pass, ms: 150, step: 1 },
    ],
  },
  acts: [
    // Watches the flame dance in her hand.
    {
      weight: 4,
      repeat: [1, 3],
      frames: [
        { pose: stand, ms: 320 },
        { pose: standLeft, ms: 260 },
        { pose: stand, ms: 300 },
        { pose: standRight, ms: 280 },
        { pose: standLeft, ms: 320 },
        { pose: blink, ms: 130 },
        { pose: standRight, ms: 300 },
      ],
    },
    // Looks back and tosses her hair.
    {
      weight: 3,
      frames: [
        { pose: lookBack, ms: 1000 },
        { pose: toss, ms: 220 },
        { pose: blink, ms: 180 },
        { pose: toss, ms: 220 },
        { pose: stand, ms: 700 },
      ],
    },
    // Juggles two fireballs.
    {
      weight: 3,
      repeat: [4, 8],
      frames: [
        { pose: juggleA, ms: 160 },
        { pose: juggleB, ms: 110 },
        { pose: juggleC, ms: 160 },
        { pose: juggleB, ms: 110 },
      ],
    },
    // Shows off, and singes her own hair.
    {
      weight: 2,
      frames: [
        { pose: standLeft, ms: 300 },
        { pose: flare, ms: 260 },
        { pose: stand, ms: 160 },
        { pose: flare, ms: 260 },
        { pose: flareWatched, ms: 320 },
        { pose: blast, ms: 200 },
        { pose: singed, ms: 900 },
        { pose: singedBlink, ms: 160 },
        { pose: singed, ms: 500 },
        { pose: singedBlink, ms: 160 },
        { pose: singedEyeRoll, ms: 1200 },
        { pose: toss, ms: 220 },
        { pose: stand, ms: 500 },
      ],
    },
    // Toasts a marshmallow for a little too long.
    {
      weight: 2,
      frames: [
        { pose: crouch, ms: 160 },
        ...[1, 2, 3, 4].flatMap(() => [
          { pose: toastLeft, ms: 340 },
          { pose: toastRight, ms: 340 },
        ]),
        { pose: toastBlink, ms: 140 },
        { pose: toastLeft, ms: 340 },
        { pose: burnt, ms: 900 },
        { pose: burntEyeRoll, ms: 1300 },
        { pose: crouch, ms: 160 },
      ],
    },
    {
      weight: 1,
      repeat: [1, 3],
      frames: [
        { pose: crouch, ms: 130 },
        { pose: jump, ms: 200, step: 2, lift: 1 },
        { pose: crouch, ms: 110, step: 1 },
      ],
    },
    // Dozes off by the fire.
    {
      weight: 1,
      repeat: [4, 8],
      frames: [
        { pose: asleep, ms: 700 },
        { pose: asleepSpark, ms: 700 },
        { pose: asleepZ, ms: 1000 },
      ],
    },
  ],
  // Rolls her eyes at you, then shows off anyway.
  greet: {
    frames: [
      { pose: eyeRoll, ms: 500 },
      { pose: eyeRollFlicker, ms: 500 },
      { pose: toss, ms: 220 },
      { pose: flare, ms: 260 },
      { pose: standLeft, ms: 160 },
      { pose: flare, ms: 420 },
      { pose: stand, ms: 500 },
    ],
  },
};
