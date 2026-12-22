import { describe, expect, it } from "vitest";

import { createExcerpt, getSearchTerms } from "./excerpt";

const marked = (text: string, query: string) => {
  const { text: excerpt, ranges } = createExcerpt(text, getSearchTerms(query));
  return { excerpt, words: ranges.map(([start, end]) => excerpt.slice(start, end)) };
};
const filler = "word ".repeat(80);

describe("createExcerpt", () => {
  it("marks what was typed at the start of words, accents included", () => {
    expect(marked("Żółwie and a tortoise", "zolw tor").words).toEqual(["Żółw", "tor"]);
    expect(marked("Z\u0307o\u0301łw", "zo").words).toEqual(["Z\u0307o\u0301"]);
  });

  it("is one line without Markdown marks", () => {
    expect(marked("## Title\n\n- a **bold** *new* `move`, 2 * 3", "bold").excerpt).toBe(
      "Title a bold new move, 2 * 3",
    );
  });

  it("cuts around the place with the most terms", () => {
    const { excerpt, words } = marked(
      `${filler}harbour ${filler}old harbour wall ${filler}`,
      "harbour wall",
    );
    expect(words).toEqual(["harbour", "wall"]);
    expect(excerpt).toMatch(/^….*old harbour wall.*…$/);
    expect(excerpt.indexOf("harbour")).toBeLessThan(40);
  });

  it("starts from the top when the words aren't in the text", () => {
    expect(marked("Nothing here", "else")).toEqual({ excerpt: "Nothing here", words: [] });
  });
});
