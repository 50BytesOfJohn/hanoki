// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { MarkdownInfo } from "@shared/ipc";

import { NoteStatus } from "./note-status";

afterEach(cleanup);

const note: MarkdownInfo = {
  type: "markdown",
  id: "note",
  workspaceId: "workspace",
  folderId: null,
  title: "Note",
  data: { markdown: "" },
  metadata: {},
  extensions: {},
  createdAt: 0,
  updatedAt: 0,
};

it("shows lines and words, catches up after typing pauses, and opens the rest", async () => {
  const view = render(<NoteStatus note={note} markdown="one" />);
  const button = screen.getByRole("button");
  expect(button.textContent).toBe("1 line·1 word");

  view.rerender(<NoteStatus note={note} markdown={"# one two\n\n- [x] three"} />);
  expect(button.textContent).toBe("1 line·1 word");
  await waitFor(() => expect(button.textContent).toBe("3 lines·3 words"));

  expect(screen.queryByText("Characters")).toBeNull();
  fireEvent.click(button);
  expect((await screen.findByText("Headings")).nextElementSibling?.textContent).toBe("1");
  expect(screen.getByText("Tasks done").nextElementSibling?.textContent).toBe("1 of 1");
  expect(screen.queryByText("Tables")).toBeNull();
});
