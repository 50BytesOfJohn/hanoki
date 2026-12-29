// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShownMedia } from "@shared/chat/media";

import { getShownMediaPart } from "./media-parts";
import { openShownMedia, showInFolder } from "./open-shown-media";
import { ShownMediaBlock } from "./shown-media";

// Media Chrome needs more of a browser than jsdom is.
vi.mock("@hanoki/ui/components/audio-player", () => ({ AudioPlayer: () => null }));
vi.mock("@hanoki/ui/components/media-player", () => ({
  VideoPlayer: () => null,
}));
vi.mock("./open-shown-media", () => ({ openShownMedia: vi.fn(), showInFolder: vi.fn() }));

beforeEach(() => {
  const Observer = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  vi.stubGlobal("ResizeObserver", Observer);
  vi.stubGlobal("IntersectionObserver", Observer);
  // Nothing has a size in jsdom, and an album without width lays nothing out.
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(680);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function picture(name: string): ShownMedia {
  return { kind: "image", source: `/${name}`, name, url: `x:${name}`, width: 4, height: 3 };
}

describe("getShownMediaPart", () => {
  const output = { items: [picture("a.png")], failed: [] };

  it("takes finished calls of the tool only", () => {
    const call = { type: "tool-showMedia", toolCallId: "1", state: "output-available", output };
    const dynamicCall = { ...call, type: "dynamic-tool", toolName: "showMedia" };
    const pendingCall = { ...call, state: "input-available" };
    const clearedCall = { ...call, output: "cleared" };
    expect(getShownMediaPart(call)).toEqual({ toolCallId: "1", output });
    expect(getShownMediaPart(dynamicCall)).toEqual({ toolCallId: "1", output });
    expect(getShownMediaPart(pendingCall)).toBeNull();
    expect(getShownMediaPart(clearedCall)).toBeNull();
    expect(getShownMediaPart({ ...call, type: "tool-readFile" })).toBeNull();
  });
});

describe("ShownMediaBlock", () => {
  it("makes one gallery of calls in a row, without repeats", () => {
    render(
      <ShownMediaBlock
        parts={[
          { toolCallId: "1", output: { items: [picture("a.png"), picture("b.png")], failed: [] } },
          { toolCallId: "2", output: { items: [picture("b.png"), picture("c.png")], failed: [] } },
        ]}
      />,
    );
    expect(screen.getAllByRole("button").map((tile) => tile.getAttribute("aria-label"))).toEqual([
      "Show a.png",
      "Show b.png",
      "Show c.png",
    ]);
  });

  it("lists files and links by name, and says what couldn't be shown", () => {
    render(
      <ShownMediaBlock
        parts={[
          {
            toolCallId: "1",
            output: {
              items: [
                { kind: "file", source: "/plan.zip", name: "plan.zip", bytes: 2_400_000 },
                { kind: "page", source: "https://example.com/a", name: "a" },
              ],
              failed: [{ source: "/photos/gone.png", error: "There is no file at this path." }],
            },
          },
        ]}
      />,
    );
    expect(screen.getByRole("button", { name: /plan\.zip/ }).textContent).toContain("2.4 MB");
    expect(screen.getByRole("button", { name: /example\.com/ })).toBeTruthy();
    expect(screen.getByText(/Couldn’t show gone\.png/)).toBeTruthy();
  });

  it.each([
    ["a picture from this computer", picture("a.png"), ["Open", "Show in folder", "Copy path"]],
    [
      "a song from the web",
      { kind: "audio", source: "https://example.com/a.mp3", name: "a.mp3", url: "x:a.mp3" },
      ["Open in browser", "Copy link"],
    ],
    [
      "a file that could run",
      { kind: "file", source: "/run.command", name: "run.command" },
      ["Show in folder", "Copy path"],
    ],
  ] satisfies [string, ShownMedia, string[]][])(
    "leads from a right click to the source of %s",
    async (_name, item, actions) => {
      const { container } = render(
        <ShownMediaBlock parts={[{ toolCallId: "1", output: { items: [item], failed: [] } }]} />,
      );
      const area = container.querySelector(
        '[data-slot="menu-context-trigger"], [data-slot="media-album"]',
      );
      fireEvent.contextMenu(area!, { button: 2 });
      // The menu is a popover, which jsdom can't show.
      const items = await screen.findAllByRole("menuitem", { hidden: true });
      expect(items.map(({ textContent }) => textContent)).toEqual(actions);

      fireEvent.click(items[0]!);
      const run = actions[0] === "Show in folder" ? showInFolder : openShownMedia;
      await waitFor(() => expect(run).toHaveBeenCalledWith(item));
    },
  );
});
