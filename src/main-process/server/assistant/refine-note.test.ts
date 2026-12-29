import { describe, expect, it } from "vitest";

import { readRefinedNote, shortenFileUrls } from "./refine-note";

const first = `hanoki-file://attachment/${"a1".repeat(32)}`;
const second = `hanoki-file://attachment/${"b2".repeat(32)}`;

describe("shortenFileUrls", () => {
  it("gives the model short addresses and puts the real ones back, in any order", () => {
    const { prompt, restore } = shortenFileUrls(`![a](${first}) [b](${second}) ![a](${first})`);
    expect(prompt).toBe("![a](hanoki-file://1) [b](hanoki-file://2) ![a](hanoki-file://1)");
    expect(restore("[b](hanoki-file://2) ![a](hanoki-file://1)")).toBe(
      `[b](${second}) ![a](${first})`,
    );
  });
});

describe("readRefinedNote", () => {
  it("drops written-out thinking and a fence around the whole note", () => {
    expect(readRefinedNote("<think>Hm.</think>\n```markdown\n# Hi\n\ntext\n```\n", "# hi")).toBe(
      "# Hi\n\ntext",
    );
  });

  it("keeps the note's own code blocks", () => {
    const code = "```\nlet a = 1;\n```";
    expect(readRefinedNote(code, "```\nlet a=1\n```")).toBe(code);
    expect(readRefinedNote(`Text\n\n${code}`, "text")).toBe(`Text\n\n${code}`);
  });
});
