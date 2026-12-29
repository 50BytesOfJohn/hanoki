// @vitest-environment jsdom

import * as React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { MarkdownEditor } from "./note-editor";

beforeAll(() => {
  Range.prototype.getClientRects = () => document.createElement("div").getClientRects();
  Range.prototype.getBoundingClientRect = () => new DOMRect();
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

describe("MarkdownEditor", () => {
  it("hydrates the selected document without emitting a content update", async () => {
    const onChange = vi.fn();
    const onBlur = vi.fn();
    const view = render(
      <MarkdownEditor
        key="document-a"
        itemId="document-a"
        workspaceId="workspace"
        folderId={null}
        markdown="Alpha persisted content"
        editable
        onChange={onChange}
        onBlur={onBlur}
      />,
    );

    await waitFor(() => {
      expect(screen.getByLabelText("Markdown rich text editor").textContent).toContain(
        "Alpha persisted content",
      );
    });

    view.rerender(
      <MarkdownEditor
        key="document-b"
        itemId="document-b"
        workspaceId="workspace"
        folderId={null}
        markdown="Beta persisted content"
        editable
        onChange={onChange}
        onBlur={onBlur}
      />,
    );
    await waitFor(() => {
      expect(screen.getByLabelText("Markdown rich text editor").textContent).toContain(
        "Beta persisted content",
      );
    });

    view.rerender(
      <MarkdownEditor
        key="document-a"
        itemId="document-a"
        workspaceId="workspace"
        folderId={null}
        markdown="Alpha persisted content"
        editable
        onChange={onChange}
        onBlur={onBlur}
      />,
    );
    await waitFor(() => {
      expect(screen.getByLabelText("Markdown rich text editor").textContent).toContain(
        "Alpha persisted content",
      );
    });

    expect(onChange).not.toHaveBeenCalled();
  });

  it("switches between rich text and preview without changing the note", async () => {
    const onChange = vi.fn();
    const note = (markdown: string, editable: boolean) => (
      <MarkdownEditor
        itemId="document"
        workspaceId="workspace"
        folderId={null}
        markdown={markdown}
        editable={editable}
        onChange={onChange}
        onBlur={() => {}}
      />
    );
    const markdown = "* [ ] todo\n\n| a |\n|---|\n| 1 |\n\n<!-- kept -->\n";
    const view = render(note(markdown, true));
    await waitFor(() => {
      expect(screen.getByLabelText("Markdown rich text editor").textContent).toContain("todo");
    });

    view.rerender(note(markdown, false));
    const preview = await screen.findByLabelText("Markdown preview");
    expect(preview.querySelector("table")).not.toBeNull();
    expect(preview.querySelector("input[type=checkbox]")).not.toBeNull();
    expect(preview.textContent).toContain("<!-- kept -->");

    view.rerender(note("Changed elsewhere", false));
    await waitFor(() => expect(preview.textContent).toBe("Changed elsewhere"));

    view.rerender(note("Changed elsewhere", true));
    await screen.findByLabelText("Markdown rich text editor");
    expect(onChange).not.toHaveBeenCalled();
  });
});
