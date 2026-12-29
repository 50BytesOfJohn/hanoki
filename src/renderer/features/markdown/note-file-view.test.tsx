// @vitest-environment jsdom
import * as React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

import { openStoredFile } from "@/features/chat/attachments/stored-file";
import { MarkdownEditor } from "./note-editor";

vi.mock("@hanoki/ui/components/audio-player", async () => {
  const { Menu, MenuContent, MenuTrigger } = await import("@hanoki/ui/components/menu");
  return {
    AudioPlayer: ({ title, menu }: { title: string; menu: React.ReactNode }) => (
      <Menu>
        <MenuTrigger>More for {title}</MenuTrigger>
        <MenuContent>{menu}</MenuContent>
      </Menu>
    ),
  };
});
vi.mock("@/features/chat/attachments/stored-file", async (load) => ({
  ...(await load<object>()),
  openStoredFile: vi.fn(),
}));

const FILE_URL = `hanoki-file://attachment/${"a".repeat(64)}`;

beforeAll(() => {
  Range.prototype.getClientRects = () => document.createElement("div").getClientRects();
  Range.prototype.getBoundingClientRect = () => new DOMRect();
  HTMLElement.prototype.showPopover = () => {};
  HTMLElement.prototype.hidePopover = () => {};
  Element.prototype.getAnimations = () => [];
  Element.prototype.scrollIntoView = () => {};
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(cleanup);

async function openMore(editable: boolean) {
  render(
    <MarkdownEditor
      itemId="note"
      workspaceId="workspace"
      folderId={null}
      markdown={`[Low Tide.mp3](${FILE_URL})`}
      editable={editable}
      onChange={() => {}}
      onBlur={() => {}}
    />,
  );
  fireEvent.click(await screen.findByText("More for Low Tide"));
  const items = await screen.findAllByRole("menuitem", { hidden: true });
  return items;
}

it("opens a sound in its app from More, and only that while reading", async () => {
  const items = await openMore(false);
  expect(items.map((item) => item.textContent)).toEqual(["Open in its app"]);
  fireEvent.click(items[0]!);
  await waitFor(() =>
    expect(openStoredFile).toHaveBeenCalledWith({ url: FILE_URL, filename: "Low Tide.mp3" }),
  );
});

it("deletes a sound from the note while editing", async () => {
  const items = await openMore(true);
  expect(items.map((item) => item.textContent)).toEqual(["Open in its app", "Delete"]);
  fireEvent.click(items[1]!);
  await waitFor(() => expect(screen.queryByText("More for Low Tide")).toBeNull());
});
