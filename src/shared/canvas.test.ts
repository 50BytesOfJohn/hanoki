import { expect, it } from "vitest";
import { isCanvasMaterial, supportsCanvasMaterial } from "./canvas";

it("allows clear backgrounds only on windows created with native transparency", () => {
  expect(isCanvasMaterial("transparent", "darwin")).toBe(true);
  expect(isCanvasMaterial("transparent", "win32")).toBe(false);
  expect(isCanvasMaterial("unknown", "darwin")).toBe(false);
  expect(isCanvasMaterial("opaque", "darwin")).toBe(true);
});

it("limits Windows materials to supported builds", () => {
  expect(supportsCanvasMaterial("win32", "10.0.22000")).toBe(false);
  expect(supportsCanvasMaterial("win32", "10.0.22621")).toBe(true);
});
