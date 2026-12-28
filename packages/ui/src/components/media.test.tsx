// @vitest-environment jsdom
import { File01Icon } from "@hugeicons/core-free-icons";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MediaAlbum, MediaFile, type MediaAlbumItem } from "./media";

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

function show(children: ReactNode) {
  return render(
    <div data-hk-scope="" data-hk-theme="light">
      {children}
    </div>,
  );
}

function pictures(count: number): MediaAlbumItem[] {
  return Array.from({ length: count }, (_, index) => ({
    key: String(index),
    kind: "image",
    name: `${index + 1}.jpg`,
    src: `${index + 1}.jpg`,
    width: 800,
    height: 600,
  }));
}

describe("MediaAlbum", () => {
  it("opens the picture or video that was pressed", () => {
    const onOpen = vi.fn();
    const video: MediaAlbumItem = { key: "v", kind: "video", name: "river.mp4", src: "river.mp4" };
    show(<MediaAlbum items={[...pictures(2), video]} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: "Show 2.jpg" }));
    fireEvent.click(screen.getByRole("button", { name: "Play river.mp4" }));
    expect(onOpen.mock.calls).toEqual([[1], [2]]);
  });

  it("says on the last tile how many more there are", () => {
    show(<MediaAlbum items={pictures(16)} onOpen={() => {}} />);
    expect(screen.getAllByRole("button")).toHaveLength(12);
    expect(screen.getByRole("button", { name: "Show 12.jpg and 4 more" })).toBeTruthy();
    expect(screen.getByText("+4")).toBeTruthy();
  });

  it("names a picture that can't be loaded", () => {
    const { container } = show(<MediaAlbum items={pictures(1)} onOpen={() => {}} />);
    fireEvent.error(container.querySelector("img")!);
    expect(screen.getByText("1.jpg can’t be shown")).toBeTruthy();
  });
});

it("MediaFile opens from its name", () => {
  const onClick = vi.fn();
  show(<MediaFile icon={File01Icon} name="Plan.pdf" detail="2 MB" onClick={onClick} />);
  fireEvent.click(screen.getByRole("button", { name: /Plan\.pdf/ }));
  expect(onClick).toHaveBeenCalledOnce();
});
