import { describe, expect, it } from "vitest";
import { getTwig } from "./chat-tree-twig";

const parents: Record<string, string | null> = {
  novel: null,
  drafts: "novel",
  ch1: "drafts",
  ch3: "drafts",
  notes: "novel",
  journal: null,
};
const parentOf = (id: string) => parents[id] ?? null;

describe("getTwig", () => {
  it("draws grey steps down to the item's folder and a sage last step ending in the seal", () => {
    const rows = ["novel", "drafts", "ch1", "ch3", "notes", "journal"];
    const twig = getTwig(rows, "ch3", parentOf);
    expect(twig.sealId).toBe("ch3");
    expect(twig.pieces.get("novel")).toEqual([{ column: 0, part: "start", accent: false }]);
    expect(twig.pieces.get("drafts")).toEqual([
      { column: 0, part: "curve", accent: false },
      { column: 1, part: "start", accent: true },
    ]);
    expect(twig.pieces.get("ch1")).toEqual([{ column: 1, part: "through", accent: true }]);
    expect(twig.pieces.get("ch3")).toEqual([{ column: 1, part: "end", accent: true }]);
    expect(twig.pieces.has("notes")).toBe(false);
  });

  it("ends on a closed folder that hides the open item", () => {
    const twig = getTwig(["novel", "drafts", "notes"], "ch3", parentOf);
    expect(twig.sealId).toBe("drafts");
    expect(twig.pieces.get("drafts")).toEqual([{ column: 0, part: "end", accent: true }]);
  });

  it("puts the seal alone on a top-level item", () => {
    const twig = getTwig(["novel", "journal"], "journal", parentOf);
    expect(twig).toEqual({ pieces: new Map(), sealId: "journal" });
  });
});
