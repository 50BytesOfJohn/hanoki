// @vitest-environment jsdom
import "../lib/jsdom.test-setup";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ColorField } from "./color-field";

afterEach(cleanup);

it("opens from its named field and commits a typed colour as hex", async () => {
  const commit = vi.fn();
  render(
    <div data-hk-scope="" data-hk-theme="dark">
      <ColorField
        label="Tint colour"
        className="extra"
        defaultValue="#336699"
        onValueCommit={(value) => commit(value)}
      />
    </div>,
  );
  const field = screen.getByRole("button", { name: "Tint colour" });
  expect(field.className).toContain("extra");
  expect(field.textContent).toContain("#336699");
  fireEvent.click(field);
  const hex = await screen.findByRole("textbox", { name: "Hex" });
  fireEvent.change(hex, { target: { value: "rebeccapurple" } });
  fireEvent.keyDown(hex, { key: "Enter" });
  expect(commit).toHaveBeenCalledWith("#663399");
  expect(field.textContent).toContain("#663399");
});

it("steps the hue from the keyboard", async () => {
  const change = vi.fn();
  render(
    <ColorField
      label="Tint colour"
      defaultValue="#336699"
      onValueChange={(value) => change(value)}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Tint colour" }));
  fireEvent.keyDown(await screen.findByRole("slider", { name: /hue/i }), {
    key: "ArrowRight",
    shiftKey: true,
  });
  expect(change).toHaveBeenCalledWith(expect.stringMatching(/^#[0-9a-f]{6}$/));
});

it("cannot be opened while disabled", () => {
  render(<ColorField label="Tint colour" defaultValue="#336699" disabled />);
  fireEvent.click(screen.getByRole("button", { name: "Tint colour" }));
  expect(screen.queryByRole("textbox", { name: "Hex" })).toBeNull();
});
