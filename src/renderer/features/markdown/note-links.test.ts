// @vitest-environment jsdom

import { describe, expect, it } from "vitest";

import { toLinkAddress } from "./note-links";
import { filterSlashGroups } from "./slash-menu";

describe("toLinkAddress", () => {
  it.each([
    ["hanoki.app/a", "https://hanoki.app/a"],
    [" http://a.b ", "http://a.b"],
    ["ana@example.com", "mailto:ana@example.com"],
    ["localhost:3000", "https://localhost:3000"],
    ["javascript:alert(1)", null],
    ["file:///etc", null],
    ["two words", null],
    ["", null],
  ])("reads %j as %j", (value, expected) => expect(toLinkAddress(value)).toBe(expected));
});

describe("the block menu", () => {
  const labels = (query: string) =>
    filterSlashGroups(query).flatMap((group) => group.items.map((item) => item.label));

  it("puts names before other words for them", () => {
    expect(labels("todo")[0]).toBe("To-do list");
    expect(labels("h2")[0]).toBe("Heading 2");
    expect(labels("photo")).toEqual(["Picture"]);
    expect(labels("warn")).toEqual(["Warning callout", "Callout"]);
    expect(labels("zzz")).toEqual([]);
  });
});
