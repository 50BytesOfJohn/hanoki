// @vitest-environment jsdom

import "../lib/jsdom.test-setup";

import { ArrowUp02Icon, Copy01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Button } from "./button";
import { CommandMatch } from "./command";
import { Input } from "./input";
import {
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "./menu";
import { Row, RowLabel } from "./row";
import { Select, SelectContent, SelectItem, SelectTrigger } from "./select";
import { Spacer, Stack } from "./stack";
import { Toggle, ToggleGroup } from "./toggle";

afterEach(cleanup);

function Scope({ children }: { children: ReactNode }) {
  return (
    <div data-hk-scope="" data-hk-theme="light">
      {children}
    </div>
  );
}

describe("CommandMatch", () => {
  it("marks the ranges and keeps the whole name", () => {
    const { container } = render(
      <CommandMatch
        text="Letter to Hana"
        ranges={[
          [0, 3],
          [10, 14],
        ]}
      />,
    );
    expect(container.textContent).toBe("Letter to Hana");
    expect([...container.querySelectorAll("mark")].map((mark) => mark.textContent)).toEqual([
      "Let",
      "Hana",
    ]);
  });
});

describe("Button", () => {
  it("keeps an icon-only word button named", () => {
    render(
      <Scope>
        <Button size="s" word icon={Search01Icon} label="Search" />
      </Scope>,
    );
    const button = screen.getByRole("button", { name: "Search" });
    expect(button.hasAttribute("data-word")).toBe(true);
    expect(button.hasAttribute("word")).toBe(false);
  });

  it("defaults to a secondary M button and keeps a caller's class", () => {
    render(
      <Scope>
        <Button className="w-full">Save</Button>
      </Scope>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.dataset.variant).toBe("secondary");
    expect(button.dataset.size).toBe("m");
    expect(button.className).toContain("w-full");
  });

  it("takes the quiet variant at size xs", () => {
    render(
      <Scope>
        <Button variant="quiet" size="xs">
          OpenRouter
        </Button>
      </Scope>,
    );
    const button = screen.getByRole("button", { name: "OpenRouter" });
    expect(button.dataset.variant).toBe("quiet");
    expect(button.dataset.size).toBe("xs");
  });

  it("names an icon-only button from its label and makes it square and ghost", () => {
    render(
      <Scope>
        <Button icon={Search01Icon} label="Search" shortcut="mod+k" />
      </Scope>,
    );
    const button = screen.getByRole("button", { name: "Search" });
    expect(button.hasAttribute("data-square")).toBe(true);
    expect(button.dataset.variant).toBe("ghost");
  });

  it("keeps an icon-only send button named and focusable while disabled", () => {
    render(
      <Scope>
        <Button variant="send" icon={ArrowUp02Icon} label="Send" disabled focusableWhenDisabled />
      </Scope>,
    );
    const button = screen.getByRole("button", { name: "Send" });
    expect(button.dataset.variant).toBe("send");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    button.focus();
    expect(document.activeElement).toBe(button);
  });

  it("stays pending while its press returns a promise", async () => {
    let finish = () => {};
    const onClick = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    render(
      <Scope>
        <Button onClick={onClick}>Send</Button>
      </Scope>,
    );
    const button = screen.getByRole("button", { name: "Send" });
    fireEvent.click(button);
    expect(button.hasAttribute("data-pending")).toBe(true);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(button.hasAttribute("data-pending")).toBe(false);
  });

  it("says what it is doing while busy, keeps focus and ignores presses", () => {
    const onClick = vi.fn();
    const view = (busyLabel: string | null) => (
      <Scope>
        <Button icon={Search01Icon} busyLabel={busyLabel} onClick={onClick}>
          Fix grammar
        </Button>
      </Scope>
    );
    const { rerender } = render(view(null));
    const button = screen.getByRole("button", { name: "Fix grammar" });
    button.focus();
    rerender(view("Fixing grammar…"));
    expect(screen.getByRole("button", { name: "Fixing grammar…" })).toBe(button);
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    rerender(view(null));
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("ToggleGroup", () => {
  it("keeps one toggle on, with one tab stop and arrow keys between them", () => {
    const onValueChange = vi.fn();
    render(
      <Scope>
        <ToggleGroup
          aria-label="View"
          defaultValue={["preview"]}
          deselectable={false}
          onValueChange={onValueChange}
        >
          <Toggle value="preview" size="s" icon={Search01Icon} label="Preview" />
          <Toggle value="source" size="s" icon={Copy01Icon} label="Markdown" />
        </ToggleGroup>
      </Scope>,
    );
    expect(screen.getByRole("group", { name: "View" })).toBeTruthy();
    const preview = screen.getByRole("button", { name: "Preview" });
    const source = screen.getByRole("button", { name: "Markdown" });
    expect([preview.tabIndex, source.tabIndex]).toEqual([0, -1]);

    fireEvent.click(preview);
    expect(preview.getAttribute("aria-pressed")).toBe("true");
    expect(onValueChange).not.toHaveBeenCalled();

    act(() => preview.focus());
    fireEvent.keyDown(preview, { key: "ArrowRight" });
    expect(document.activeElement).toBe(source);

    fireEvent.click(source);
    expect(onValueChange.mock.calls[0]?.[0]).toEqual(["source"]);
    expect(preview.getAttribute("aria-pressed")).toBe("false");
    expect(source.getAttribute("aria-pressed")).toBe("true");
  });
});

describe("Toggle", () => {
  it("reports its state with aria-pressed", () => {
    render(
      <Scope>
        <Toggle>Library</Toggle>
      </Scope>,
    );
    const toggle = screen.getByRole("button", { name: "Library" });
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
  });
});

describe("Menu", () => {
  it("runs the chosen action and marks the choice in use with a tick", async () => {
    const onAction = vi.fn();
    render(
      <Scope>
        <Menu onAction={onAction}>
          <MenuTrigger render={<Button>More</Button>} />
          <MenuContent>
            <MenuItem value="copy" icon={Copy01Icon}>
              Copy
            </MenuItem>
            <MenuRadioGroup defaultValue="name">
              <MenuRadioItem value="name">Name</MenuRadioItem>
              <MenuRadioItem value="date">Date</MenuRadioItem>
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
      </Scope>,
    );
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    const name = await screen.findByRole("menuitemradio", { name: "Name" });
    expect(name.querySelector("[data-slot=tick]")).not.toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Copy" }));
    expect(onAction).toHaveBeenCalledWith("copy", expect.anything());
  });

  it("opens at a right-click, with a set pin in sage and the reason a disabled item says", async () => {
    render(
      <Scope>
        <Menu>
          <MenuContextTrigger>A reply</MenuContextTrigger>
          <MenuContent aria-label="Reply">
            <MenuItem icon={Copy01Icon} accent>
              Unpin
            </MenuItem>
            <MenuItem disabled description="Add a model first">
              Write again
            </MenuItem>
          </MenuContent>
        </Menu>
      </Scope>,
    );
    fireEvent.contextMenu(screen.getByText("A reply"), { button: 2 });
    const unpin = await screen.findByRole("menuitem", { name: "Unpin" });
    expect(unpin.querySelector("[data-accent]")).not.toBeNull();
    const writeAgain = screen.getByRole("menuitem", { name: /Write again/ });
    expect(writeAgain.getAttribute("aria-disabled")).toBe("true");
    expect(writeAgain.textContent).toContain("Add a model first");
  });

  it("opens without animation from the keyboard", async () => {
    render(
      <Scope>
        <Menu>
          <MenuTrigger render={<Button>More</Button>} />
          <MenuContent aria-label="More">
            <MenuItem>Copy</MenuItem>
          </MenuContent>
        </Menu>
      </Scope>,
    );
    const trigger = screen.getByRole("button", { name: "More" });
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    const menu = await screen.findByRole("menu", { name: "More" });
    expect(menu.hasAttribute("data-instant")).toBe(true);
  });
});

describe("Select", () => {
  it("shows the chosen value in the field", async () => {
    const onValueChange = vi.fn();
    render(
      <Scope>
        <Select defaultValue="high" onValueChange={onValueChange}>
          <SelectTrigger aria-label="Thinking" />
          <SelectContent>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="high">High</SelectItem>
          </SelectContent>
        </Select>
      </Scope>,
    );
    const trigger = screen.getByRole("combobox", { name: "Thinking" });
    expect(trigger.textContent).toContain("High");
    fireEvent.click(trigger);
    fireEvent.click(await screen.findByRole("option", { name: "Low" }));
    expect(onValueChange).toHaveBeenCalledWith("low", expect.anything());
  });
});

describe("Input", () => {
  it("is a named text field", () => {
    render(
      <Scope>
        <Input aria-label="Filter" icon={Search01Icon} placeholder="Filter" />
      </Scope>,
    );
    expect(screen.getByRole("textbox", { name: "Filter" })).toBeTruthy();
  });
});

describe("layout", () => {
  it("spaces a stack with the system's gaps", () => {
    render(
      <Stack gap="section" data-testid="stack">
        <span>a</span>
        <Spacer />
      </Stack>,
    );
    expect(screen.getByTestId("stack").style.gap).toBe("var(--hk-space-section)");
  });

  it("marks the open row as the current page and renders as the element given", () => {
    render(
      <Row current render={<button type="button" />}>
        <RowLabel>Chapter 3</RowLabel>
      </Row>,
    );
    const row = screen.getByRole("button", { name: "Chapter 3" });
    expect(row.getAttribute("aria-current")).toBe("page");
  });
});
