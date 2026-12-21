// @vitest-environment jsdom
import "../lib/jsdom.test-setup";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, expect, it, vi } from "vitest";
import { Slider } from "./slider";

afterEach(cleanup);

it("supports keyboard steps, endpoints and agent changes", async () => {
  const agent = createAgent();
  render(
    <div data-hk-scope="" data-hk-theme="light">
      <Slider label="Grain strength" className="extra" defaultValue={50} />
    </div>,
  );
  const input = screen.getByRole<HTMLInputElement>("slider", { name: "Grain strength" });
  expect(input.closest(".extra")).toBeTruthy();
  input.focus();
  expect(document.activeElement).toBe(input);
  for (const [key, value] of [
    ["ArrowRight", "51"],
    ["ArrowDown", "50"],
    ["Home", "0"],
    ["End", "100"],
  ]) {
    fireEvent.keyDown(input, { key });
    fireEvent.keyUp(input, { key });
    expect(input.value).toBe(value);
  }
  expect(agent.snapshot().map((entry) => entry.label)).toContain("Grain strength");
  await act(async () => {
    await agent.act({ steps: [{ ref: "Grain strength", action: "setValue", args: [35] }] });
  });
  expect(input.value).toBe("35");
});

it("respects a controlled value and disabled state", () => {
  const change = vi.fn();
  const view = (disabled: boolean) => (
    <div data-hk-scope="" data-hk-theme="dark" data-hk-density="compact">
      <Slider label="Image opacity" value={20} disabled={disabled} onValueChange={change} />
    </div>
  );
  const { rerender } = render(view(false));
  const input = screen.getByRole<HTMLInputElement>("slider", { name: "Image opacity" });
  fireEvent.keyDown(input, { key: "ArrowRight" });
  expect(change).toHaveBeenCalledWith(21, expect.anything());
  expect(input.value).toBe("20");
  rerender(view(true));
  expect(input.disabled).toBe(true);
  fireEvent.keyDown(input, { key: "ArrowRight" });
  expect(change).toHaveBeenCalledTimes(1);
});
