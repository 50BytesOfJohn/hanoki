/**
 * What the grains in the hero can settle into. Each shape is drawn once on a small canvas and
 * sampled: opacity is how densely grains land there, brightness is how brightly they are lit.
 * Every shape stands on the bottom edge, because in the hero that edge is the app window.
 */

const WIDTH = 800;
const HEIGHT = 460;
/** One unit is half the width of a shape. */
const UNIT = WIDTH / 2;

/** The mark from design/brand/logo/mark.svg, and the box it sits in. */
export const BUSH_PATH =
  "M298 814C206 814 226 687 295 608C339 559 397 539 450 560C481 476 561 409 647 409C722 409 791 459 814 531C901 488 1003 594 1003 717C1003 779 976 814 940 814Z";
export const BUSH_BOX = { x: 226, y: 409, width: 777, height: 405 };

type Draw = (c: CanvasRenderingContext2D) => void;

const tone = (light: number, density = 1) => {
  const v = Math.round(light * 160);
  return `rgba(${v},${v},${v},${density})`;
};

function fill(c: CanvasRenderingContext2D, style: string, path: string) {
  c.fillStyle = style;
  c.fill(new Path2D(path));
}

const bush: Draw = (c) => {
  const s = (WIDTH * 0.96) / BUSH_BOX.width;
  c.translate(WIDTH * 0.02, HEIGHT - BUSH_BOX.height * s);
  c.scale(s, s);
  c.translate(-BUSH_BOX.x, -BUSH_BOX.y);
  fill(c, tone(1), BUSH_PATH);
};

const lighthouse: Draw = (c) => {
  // The beam first, so the lamp room sits on top of it.
  const beam = c.createLinearGradient(420, 0, 800, 0);
  beam.addColorStop(0, tone(1.5, 0.5));
  beam.addColorStop(1, tone(1.5, 0));
  c.fillStyle = beam;
  c.fill(new Path2D("M420 78L800 6V150L420 94Z"));
  const back = c.createLinearGradient(380, 0, 60, 0);
  back.addColorStop(0, tone(1.5, 0.32));
  back.addColorStop(1, tone(1.5, 0));
  c.fillStyle = back;
  c.fill(new Path2D("M380 78L60 22V134L380 94Z"));

  fill(c, tone(1), "M356 128H444L468 400H332Z");
  fill(c, tone(0.55), "M351 178H449L455 238H345Z M340 302H460L466 366H334Z");
  fill(c, tone(0.8), "M340 114H460V130H340Z");
  fill(c, tone(1.6), "M370 66H430V114H370Z");
  fill(c, tone(0.8), "M360 66C364 34 384 22 400 14C416 22 436 34 440 66Z");
  fill(
    c,
    tone(0.85),
    "M96 460C100 414 152 396 200 404C226 366 292 352 338 376C400 350 470 356 502 388C560 370 640 392 664 424C690 426 704 442 706 460Z",
  );
  fill(c, tone(1), "M520 400V346L560 316L600 346V404Z");
  fill(c, tone(1.6), "M550 358H570V384H550Z");
};

const inn: Draw = (c) => {
  fill(c, tone(0.7), "M508 60H552V170H508Z");
  fill(c, tone(0.9), "M210 214H590V460H210Z");
  fill(c, tone(1.05), "M170 226L300 66H500L630 226Z");
  fill(c, tone(0.8), "M590 300H720V460H590Z");
  fill(c, tone(1), "M570 308L640 226H690L748 308Z");
  fill(c, tone(1.65), "M250 270H320V336H250Z M480 270H550V336H480Z M630 344H680V392H630Z");
  fill(c, tone(1.65), "M382 128H418V166H382Z");
  fill(c, tone(0.45), "M362 460V330C362 290 438 290 438 330V460Z");
  c.fillStyle = tone(0.9);
  c.fillRect(281, 270, 7, 66);
  c.fillRect(511, 270, 7, 66);
  c.fillRect(250, 299, 70, 6);
  c.fillRect(480, 299, 70, 6);
  // The sign, and smoke that has somewhere to be.
  fill(c, tone(1), "M118 262H212V272H118Z M126 272H194V322H126Z");
  fill(c, tone(1), "M40 460C60 430 120 424 160 444C180 436 204 440 212 460Z");
  c.strokeStyle = tone(1.3, 0.35);
  c.lineWidth = 22;
  c.lineCap = "round";
  c.stroke(new Path2D("M534 40C520 14 560 8 590 18C626 30 650 10 690 14"));
};

const book: Draw = (c) => {
  fill(
    c,
    tone(0.6),
    "M58 210V460H742V210L720 206V436C610 404 480 412 400 452C320 412 190 404 80 436V206Z",
  );
  fill(c, tone(1.05), "M392 146C310 92 190 84 88 116V420C190 392 316 398 392 436Z");
  fill(c, tone(1.05), "M408 146C490 92 610 84 712 116V420C610 392 484 398 408 436Z");
  c.strokeStyle = tone(0.5);
  c.lineWidth = 9;
  c.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const y = 176 + i * 44;
    c.stroke(new Path2D(`M130 ${y - 14}C200 ${y - 32} 290 ${y - 24} 350 ${y + 8}`));
    if (i < 3)
      c.stroke(
        new Path2D(
          `M670 ${y - 14}C600 ${y - 32} ${i === 2 ? 560 : 510} ${y - 26} ${i === 2 ? 540 : 450} ${i === 2 ? y - 24 : y + 8}`,
        ),
      );
  }
  fill(c, tone(1.6), "M588 92L630 92V214L609 192L588 214Z");
};

const pot: Draw = (c) => {
  fill(c, tone(0.7), "M96 268H210V304H132V340H210V376H96Z M704 268H590V304H668V340H590V376H704Z");
  fill(c, tone(1), "M180 240H620V390C620 436 588 460 548 460H252C212 460 180 436 180 390Z");
  fill(c, tone(0.62), "M180 262H620V278H180Z");
  fill(c, tone(1.15), "M196 226C206 168 300 146 400 146C500 146 594 168 604 226Z");
  fill(c, tone(0.7), "M372 146V122C372 98 428 98 428 122V146Z");
  c.strokeStyle = tone(1.4, 0.4);
  c.lineWidth = 20;
  c.lineCap = "round";
  for (const x of [290, 400, 510])
    c.stroke(
      new Path2D(
        `M${x} ${x === 400 ? 78 : 116}c-26 -24 26 -38 0 -64${x === 400 ? "" : "c-16 -14 -4 -26 4 -34"}`,
      ),
    );
};

const night: Draw = (c) => {
  fill(
    c,
    tone(1.35),
    "M474 26C420 40 384 90 384 146C384 218 442 276 514 276C566 276 610 246 632 202C612 212 592 216 570 216C500 216 446 162 446 94C446 68 456 44 474 26Z",
  );
  for (const [x, y, r] of [
    [170, 92, 26],
    [286, 188, 16],
    [700, 88, 20],
    [92, 236, 13],
    [306, 48, 12],
    [728, 236, 14],
  ])
    fill(
      c,
      tone(1.6),
      `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`,
    );
  fill(
    c,
    tone(0.85),
    "M20 460C40 400 130 372 206 388C262 332 372 324 432 372C520 344 610 366 640 402C710 392 770 420 782 460Z",
  );
  // Somebody took a telescope up there.
  c.strokeStyle = tone(1.1);
  c.lineWidth = 8;
  c.stroke(new Path2D("M252 296L226 370M252 296L282 362M252 296V362"));
  c.lineWidth = 22;
  c.stroke(new Path2D("M216 310L300 262"));
};

const drawings = { bush, lighthouse, inn, book, pot, night } satisfies Record<string, Draw>;
export type GrainShape = keyof typeof drawings;

/** `count` grains as x, y, light. x runs -1 to 1, y is height above the ground. */
export function sampleShape(shape: GrainShape, count: number): Float32Array {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const grains = new Float32Array(count * 3);
  if (!context) return grains;
  drawings[shape](context);
  const { data } = context.getImageData(0, 0, WIDTH, HEIGHT);

  // A running total of opacity turns one random number into a pixel.
  const totals = new Float32Array(WIDTH * HEIGHT);
  let total = 0;
  for (let i = 0; i < totals.length; i++) {
    total += (data[i * 4 + 3] ?? 0) / 255;
    totals[i] = total;
  }

  const order = Array.from({ length: count }, () => {
    const wanted = Math.random() * total;
    let low = 0;
    let high = totals.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((totals[middle] ?? 0) < wanted) low = middle + 1;
      else high = middle;
    }
    const x = ((low % WIDTH) + Math.random()) / UNIT - 1;
    return { x, y: (HEIGHT - Math.floor(low / WIDTH) - Math.random()) / UNIT, i: low };
  });
  // Roughly left to right in every shape, so a morph blows across instead of exploding.
  const sorted = order
    .map((grain) => ({ grain, rank: grain.x + Math.random() * 0.5 }))
    .sort((a, b) => a.rank - b.rank);
  sorted.forEach(({ grain }, n) => {
    grains.set([grain.x, grain.y, (data[grain.i * 4] ?? 0) / 160], n * 3);
  });
  return grains;
}

/** Grains lying on the ground, before anything has grown. */
export function sampleGround(count: number): Float32Array {
  const grains = new Float32Array(count * 3);
  for (let n = 0; n < count; n++)
    grains.set([(n / count) * 3.2 - 1.6, Math.random() ** 4 * 0.03, 0.8], n * 3);
  return grains;
}
