import { describe, expect, it } from "vitest";

import { getNoteCounts, getNoteStats, getReadingMinutes } from "./note-stats";

describe("note stats", () => {
  it("counts nothing in an empty note", () => {
    expect(getNoteCounts("")).toEqual({ lines: 0, words: 0 });
    expect(Object.values(getNoteStats("")).every((value) => value === 0)).toBe(true);
    expect(getReadingMinutes(0)).toBe(0);
  });

  it("counts source lines, blank ones included, without the final line break", () => {
    expect(getNoteCounts("one").lines).toBe(1);
    expect(getNoteCounts("one\n\ntwo\n").lines).toBe(3);
    expect(getNoteCounts("one\r\ntwo").lines).toBe(2);
  });

  it("counts the words a reader sees, not the Markdown", () => {
    const markdown =
      "# Two words\n\nIt's **well-known** — see [the docs](https://example.com/a) and [[Note|my note]].";
    expect(getNoteCounts(markdown).words).toBe(10);
    expect(getNoteStats(markdown)).toMatchObject({
      headings: 1,
      paragraphs: 1,
      sentences: 1,
      links: 1,
      noteLinks: 1,
    });
  });

  it("leaves out list numbers, task boxes and rules", () => {
    expect(getNoteCounts("1. one\n- [x] two\n- [ ] three\n\n---\n> in 2024").words).toBe(5);
    expect(getNoteCounts("żółw — ćma\u00a0ok").words).toBe(3);
  });

  it("counts characters with and without spaces", () => {
    expect(getNoteStats("**żółw** a 🐢")).toMatchObject({
      characters: 8,
      charactersWithoutSpaces: 6,
    });
  });

  it("counts words in scripts without spaces", () => {
    expect(getNoteCounts("今日は天気がいいです").words).toBeGreaterThan(2);
  });

  it("counts the note's structure, nested lists too", () => {
    const stats = getNoteStats(
      [
        "- [x] done",
        "- [ ] open",
        "  - nested",
        "",
        "> A quote. Of two sentences.",
        "",
        "```js",
        "[[not a link]]",
        "```",
        "",
        "| a | b |",
        "| - | - |",
        "| c | d |",
        "",
        "![alt words](image.png)",
      ].join("\n"),
    );
    expect(stats).toMatchObject({
      sentences: 5,
      paragraphs: 1,
      listItems: 3,
      tasks: 2,
      tasksDone: 1,
      quotes: 1,
      codeBlocks: 1,
      tables: 1,
      images: 1,
      noteLinks: 0,
    });
  });

  it("reads callouts as text, not as their signs", () => {
    const note = "> [!question]- Why now\n> Because it helps.";
    expect(getNoteCounts(note).words).toBe(5);
    expect(getNoteStats(note)).toMatchObject({ quotes: 0, paragraphs: 1, sentences: 1 });
  });
});
