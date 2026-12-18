// @vitest-environment jsdom

import "../lib/jsdom.test-setup";

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";

import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "./alert-dialog";
import { Button } from "./button";
import {
  Dialog,
  DialogBar,
  DialogBody,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./dialog";

afterEach(cleanup);

function Scope({ children }: { children: ReactNode }) {
  return (
    <div data-hk-scope="" data-hk-theme="light">
      {children}
    </div>
  );
}

const settle = () => act(async () => {});

function Details({ children }: { children?: ReactNode }) {
  return (
    <Scope>
      <Dialog>
        <DialogTrigger render={<Button />}>Details</DialogTrigger>
        <DialogContent className="extra">
          <DialogHeader>
            <DialogTitle>Chat details</DialogTitle>
            <DialogDescription>How this chat is named.</DialogDescription>
          </DialogHeader>
          <DialogBody>{children}</DialogBody>
          <DialogFooter>
            <DialogClose>Cancel</DialogClose>
            <DialogClose variant="primary">Save</DialogClose>
          </DialogFooter>
          <DialogCloseButton />
        </DialogContent>
      </Dialog>
    </Scope>
  );
}

describe("Dialog", () => {
  it("opens a named, described M dialog and keeps a caller's class", async () => {
    render(<Details />);
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    await settle();

    const dialog = screen.getByRole("dialog", { name: "Chat details" });
    const describedBy = dialog.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(describedBy)?.textContent).toBe("How this chat is named.");
    expect(dialog.dataset.size).toBe("m");
    expect(dialog.classList).toContain("extra");
    expect(dialog.classList).toContain("bg-hk-pop");
    expect(screen.getByRole("button", { name: "Save" }).dataset.variant).toBe("primary");
  });

  it("closes with Escape and with its × button, returning focus to the trigger", async () => {
    render(<Details />);
    const trigger = screen.getByRole("button", { name: "Details" });

    fireEvent.click(trigger);
    await settle();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("draws a large dialog with a bar that holds the title and its own close button", async () => {
    render(
      <Scope>
        <Dialog defaultOpen>
          <DialogContent size="l">
            <DialogBar closeLabel="Close the map">
              <DialogTitle>Map</DialogTitle>
            </DialogBar>
          </DialogContent>
        </Dialog>
      </Scope>,
    );
    await settle();

    const dialog = screen.getByRole("dialog", { name: "Map" });
    expect(dialog.dataset.size).toBe("l");
    fireEvent.click(screen.getByRole("button", { name: "Close the map" }));
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("steps back under a confirmation opened inside it, and Escape closes only the top one", async () => {
    render(
      <Details>
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="danger" />}>Delete chat…</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogTitle>Delete “Letter to Mika”?</AlertDialogTitle>
            <AlertDialogDescription>It goes for good.</AlertDialogDescription>
            <AlertDialogActions>
              <AlertDialogClose>Cancel</AlertDialogClose>
              <AlertDialogClose variant="confirm">Delete</AlertDialogClose>
            </AlertDialogActions>
          </AlertDialogContent>
        </AlertDialog>
      </Details>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    await settle();
    const details = screen.getByRole("dialog", { name: "Chat details" });
    expect(details.hasAttribute("data-nested-open")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Delete chat…" }));
    await settle();
    const question = screen.getByRole("alertdialog", { name: "Delete “Letter to Mika”?" });
    expect(question.dataset.size).toBe("s");
    expect(details.hasAttribute("data-nested-open")).toBe(true);
    expect(details.style.getPropertyValue("--dialog-stack")).toBe("1");

    fireEvent.keyDown(question, { key: "Escape" });
    await settle();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(details.isConnected).toBe(true);
    expect(details.hasAttribute("data-nested-open")).toBe(false);
  });
});
