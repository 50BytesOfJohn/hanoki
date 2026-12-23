import { describe, expect, it } from "vitest";

import { getPastedFiles } from "./transfer-files";

function clipboard(names: string[], text: string): DataTransfer {
  return {
    files: names.map((name) => ({ name })),
    getData: () => text,
  } as unknown as DataTransfer;
}

describe("getPastedFiles", () => {
  it("takes a picture and files copied in Finder", () => {
    expect(getPastedFiles(clipboard(["image.png"], ""))).toHaveLength(1);
    expect(getPastedFiles(clipboard(["a.pdf", "b.txt"], "a.pdf\rb.txt"))).toHaveLength(2);
  });

  it("leaves text alone, also when it comes with a picture of itself", () => {
    expect(getPastedFiles(clipboard([], "hello"))).toEqual([]);
    expect(getPastedFiles(clipboard(["image.png"], "Name\tAge"))).toEqual([]);
  });
});
