import { describe, expect, it } from "vitest";

import { canOpenMediaFile, getLocalMediaPath, isWebLink, toLocalMediaUrl } from "./media";

describe("local media URLs", () => {
  it("keep a path whole, whatever is in its name", () => {
    for (const path of ["/Users/me/A film #2?.mp4", "/tmp/100%.png", "C:\\Zdjęcia\\łąka.jpg"]) {
      expect(getLocalMediaPath(toLocalMediaUrl(path))).toBe(path);
    }
  });

  it("leave out the moment a player asks for", () => {
    expect(getLocalMediaPath(`${toLocalMediaUrl("/a #1.mp4")}#t=0.1`)).toBe("/a #1.mp4");
  });

  it("are told apart from other URLs", () => {
    expect(getLocalMediaPath("https://example.com/a.mp4")).toBeNull();
    expect(getLocalMediaPath(`${toLocalMediaUrl("")}%E0%A4%A`)).toBeNull();
  });
});

it("only takes http and https as web links", () => {
  expect(isWebLink("HTTPS://example.com/a.png")).toBe(true);
  expect(isWebLink("file:///a.png")).toBe(false);
  expect(isWebLink("/https://a.png")).toBe(false);
});

it("opens only files that can't run", () => {
  expect(canOpenMediaFile("/a/film.MP4")).toBe(true);
  for (const name of ["run.command", "App.app", "photo.png.sh", "page.html", "drawing.svg", "x"]) {
    expect(canOpenMediaFile(`/a/${name}`)).toBe(false);
  }
});
