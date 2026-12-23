// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AttachmentFile,
  AttachmentLine,
  AttachmentLink,
  AttachmentPhoto,
  Attachments,
} from "./attachments";

afterEach(cleanup);

describe("Attachments", () => {
  it("names each remove button after its file", () => {
    const onRemove = vi.fn();
    render(
      <div data-hk-scope="" data-hk-theme="light">
        <Attachments
          aria-label="Attached files"
          note="This model can't see pictures"
          photos={
            <AttachmentPhoto name="river.png" src="x.png" onRemove={() => onRemove("river")} />
          }
        >
          <AttachmentFile name="Plan.pdf" onRemove={() => onRemove("plan")} />
        </Attachments>
      </div>,
    );
    expect(screen.getByRole("region", { name: "Attached files" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("This model can't see pictures");
    fireEvent.click(screen.getByRole("button", { name: "Remove river.png" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Plan.pdf" }));
    expect(onRemove.mock.calls).toEqual([["river"], ["plan"]]);
  });

  it("marks a file still being read", () => {
    render(<AttachmentFile name="Book.epub" pending />);
    expect(screen.getByRole("listitem").getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("opens a sent file from its name", () => {
    const onOpen = vi.fn();
    render(
      <AttachmentLine>
        With <AttachmentLink onClick={onOpen}>Plan.pdf</AttachmentLink>
      </AttachmentLine>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Plan.pdf" }));
    expect(onOpen).toHaveBeenCalledOnce();
  });
});
