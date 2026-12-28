// @vitest-environment jsdom
import "../lib/jsdom.test-setup";
import { Copy01Icon } from "@hugeicons/core-free-icons";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CaretMenu, CaretMenuItem, useCaretMenu } from "./caret-menu";
import { Toolbar, ToolbarButton } from "./toolbar";

afterEach(cleanup);

function Example({ onChoose }: { onChoose: (value: string) => void }) {
  const menu = useCaretMenu({ values: ["a", "b"], onChoose });
  return (
    <>
      <textarea aria-label="Text" onKeyDown={(event) => menu.onKeyDown(event.nativeEvent)} />
      <CaretMenu aria-label="Blocks" {...menu.props}>
        <CaretMenuItem value="a">Alpha</CaretMenuItem>
        <CaretMenuItem value="b">Beta</CaretMenuItem>
      </CaretMenu>
    </>
  );
}

describe("CaretMenu", () => {
  it("is driven from the text and chosen by key or click", () => {
    const onChoose = vi.fn();
    render(<Example onChoose={onChoose} />);
    const text = screen.getByLabelText("Text");
    fireEvent.keyDown(text, { key: "ArrowDown" });
    fireEvent.keyDown(text, { key: "Enter" });
    expect(onChoose).toHaveBeenLastCalledWith("b");
    fireEvent.click(screen.getByRole("option", { name: "Alpha" }));
    expect(onChoose).toHaveBeenLastCalledWith("a");
  });
});

describe("Toolbar", () => {
  it("leaves the text its focus and selection", () => {
    render(
      <Toolbar aria-label="Formatting">
        <ToolbarButton icon={Copy01Icon} label="Copy" />
      </Toolbar>,
    );
    expect(screen.getByRole("toolbar", { name: "Formatting" })).toBeTruthy();
    expect(fireEvent.mouseDown(screen.getByRole("button", { name: "Copy" }))).toBe(false);
  });
});
