// @vitest-environment jsdom

import "@hanoki/ui/lib/jsdom.test-setup";

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { Button } from "@hanoki/ui/components/button";
import { Menu, MenuContent, MenuTrigger } from "@hanoki/ui/components/menu";
import { MarkdownPaneProvider } from "./markdown-pane-context";
import { NoteViewMenu, NoteViewSubmenu } from "./note-view-menu";

afterEach(cleanup);

it("names the view in use and switches to another", async () => {
  render(
    <MarkdownPaneProvider>
      <NoteViewMenu />
    </MarkdownPaneProvider>,
  );
  const trigger = screen.getByRole("button", { name: /^Note view:\s?Rich text$/ });

  fireEvent.click(trigger);
  const current = await screen.findByRole("menuitemradio", { name: "Rich text" });
  expect(current.getAttribute("aria-checked")).toBe("true");

  fireEvent.click(screen.getByRole("menuitemradio", { name: "Markdown" }));
  await waitFor(() => expect(trigger.textContent).toBe("Note view: Markdown"));
  await waitFor(() => expect(trigger.getAttribute("aria-expanded")).toBe("false"));
});

it("offers the views in a submenu, and a choice closes the whole menu", async () => {
  render(
    <MarkdownPaneProvider>
      <Menu>
        <MenuTrigger render={<Button />}>Title</MenuTrigger>
        <MenuContent>
          <NoteViewSubmenu />
        </MenuContent>
      </Menu>
      <NoteViewMenu />
    </MarkdownPaneProvider>,
  );
  const title = screen.getByRole("button", { name: "Title" });
  const status = screen.getByRole("button", { name: /^Note view:/ });

  fireEvent.click(title);
  fireEvent.click(await screen.findByRole("menuitem", { name: "View" }));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Preview" }));
  await waitFor(() => expect(status.textContent).toBe("Note view: Preview"));
  await waitFor(() => expect(title.getAttribute("aria-expanded")).toBe("false"));
});
