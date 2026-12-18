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
  it("steps down through each folder and curves into the open item", () => {
    const rows = ["novel", "drafts", "ch1", "ch3", "notes", "journal"];
    const twig = getTwig(rows, "ch3", parentOf);
    expect(twig.endId).toBe("ch3");
    expect(twig.pieces.get("novel")).toEqual([{ column: 0, part: "start" }]);
    expect(twig.pieces.get("drafts")).toEqual([
      { column: 0, part: "curve" },
      { column: 1, part: "start" },
    ]);
    expect(twig.pieces.get("ch1")).toEqual([{ column: 1, part: "through" }]);
    expect(twig.pieces.get("ch3")).toEqual([{ column: 1, part: "curve" }]);
    expect(twig.pieces.has("notes")).toBe(false);
  });

  it("ends on a closed folder that hides the open item", () => {
    const twig = getTwig(["novel", "drafts", "notes"], "ch3", parentOf);
    expect(twig.endId).toBe("drafts");
    expect(twig.pieces.get("drafts")).toEqual([{ column: 0, part: "curve" }]);
  });

  it("draws no path for a top-level item", () => {
    const twig = getTwig(["novel", "journal"], "journal", parentOf);
    expect(twig).toEqual({ pieces: new Map(), endId: "journal" });
  });
});
