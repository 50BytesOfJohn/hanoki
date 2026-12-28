import { describe, expect, it } from "vitest";

import { drawNameAvatar } from "./name-avatar";

const NAMES = ["Default", "Writing", "Writings", "Work", "Novel", "研究", "🌿", "a", "b", ""];

describe("drawNameAvatar", () => {
  it("draws the same picture for the same name, whatever its case and outer spaces", () => {
    expect(drawNameAvatar("Writing")).toBe(drawNameAvatar("Writing"));
    expect(drawNameAvatar("  writing ")).toBe(drawNameAvatar("Writing"));
  });

  it("draws a different picture for each name", () => {
    expect(new Set(NAMES.map(drawNameAvatar)).size).toBe(NAMES.length);
  });

  it("blends two or three colours and never puts the name in the picture", () => {
    for (const name of [...NAMES, `<script>"'&`]) {
      const svg = decodeURIComponent(drawNameAvatar(name).slice("data:image/svg+xml,".length));
      const colours = new Set(svg.match(/oklch\([^)]+\)/g));
      expect(colours.size).toBeGreaterThanOrEqual(2);
      expect(colours.size).toBeLessThanOrEqual(3);
      expect(svg).not.toContain("NaN");
      expect(svg).not.toContain("script");
    }
  });
});
