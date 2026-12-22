import { expect, it } from "vitest";
import { glareOf, scrimFor } from "./scrim";

const pixels = (...greys: number[]) =>
  new Uint8ClampedArray(greys.flatMap((grey) => [grey, grey, grey, 255]));

it("leaves dark images alone at any opacity", () => {
  expect(scrimFor(glareOf(pixels(10, 40, 60)), 100)).toBe(0);
});

it("holds a white image at the lightest readable grey, however opaque", () => {
  const glare = glareOf(pixels(255, 255));
  for (const opacity of [30, 60, 100]) {
    const shown = 15 + (glare - 15) * (opacity / 100) * (1 - scrimFor(glare, opacity));
    expect(shown).toBeCloseTo(71);
  }
});

it("ignores a few bright specks", () => {
  expect(glareOf(pixels(...Array(99).fill(30), 255))).toBeCloseTo(30);
});
