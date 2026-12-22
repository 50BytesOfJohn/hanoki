import { expect, it } from "vitest";
import { colorsOf } from "./wallpaper";

const image = (...parts: Array<[number, [number, number, number]]>) =>
  new Uint8ClampedArray(
    parts.flatMap(([count, rgb]) => Array.from({ length: count }, () => [...rgb, 255]).flat()),
  );

it("finds the colour in a mostly dark image", () => {
  const [color] = colorsOf(image([800, [12, 12, 14]], [200, [40, 90, 200]]));
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16));
  expect(b).toBeGreaterThan(g);
  expect(g).toBeGreaterThan(r);
});

it("finds none in a greyscale image", () => {
  expect(colorsOf(image([500, [20, 20, 20]], [500, [200, 200, 200]]))).toEqual([]);
});

it("finds a second colour only when the image has another hue", () => {
  expect(colorsOf(image([600, [40, 90, 200]], [400, [210, 110, 40]]))).toHaveLength(2);
  expect(colorsOf(image([1000, [40, 90, 200]]))).toHaveLength(1);
});
