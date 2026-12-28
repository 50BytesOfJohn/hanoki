import { expect, it } from "vitest";

import { describeShownMedia } from "./media-tool";

it("tells the model what was shown and what wasn't, and nothing else", () => {
  const text = describeShownMedia({
    items: [
      { kind: "image", source: "/a.png", name: "a.png" },
      { kind: "image", source: "/b.png", name: "b.png" },
      { kind: "video", source: "/c.mp4", name: "c.mp4" },
    ],
    failed: [{ source: "/d.png", error: "There is no file at this path." }],
  });
  expect(text).toBe(
    "The user now sees 2 pictures; 1 video.\nCouldn't show:\n/d.png: There is no file at this path.",
  );
});
