// @vitest-environment jsdom
import "../../../../../packages/ui/src/lib/jsdom.test-setup";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ALL_SECTION, type ModelPickerSection } from "./model-picker-data";
import { ModelPickerFoldButton, ModelPickerSections } from "./model-picker-sections";
import { useModelPickerPreferences } from "./model-picker-store";

const PINNED: ModelPickerSection = { id: "pinned", kind: "pinned", label: "Pinned", rows: [] };

const onShow = vi.fn();
const onOpenLibrary = vi.fn();

function Column({ matches = null }: { matches?: ReadonlyMap<string, number> | null }) {
  const isFolded = useModelPickerPreferences((state) => state.isFolded);
  return (
    <div data-hk-scope="" data-hk-theme="light">
      <ModelPickerSections
        sections={[PINNED, ALL_SECTION]}
        activeId="pinned"
        matches={matches}
        isFolded={isFolded}
        onShow={onShow}
        onOpenLibrary={onOpenLibrary}
      />
      <ModelPickerFoldButton />
    </div>
  );
}

beforeEach(() => useModelPickerPreferences.setState({ isFolded: false }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("folds to logos with every button in the same order and still named", () => {
  render(<Column />);
  const before = screen.getAllByRole("button");
  fireEvent.click(screen.getByRole("button", { name: "Hide names" }));

  expect(screen.getAllByRole("button")).toEqual(before);
  expect(screen.queryByText("Manage models")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Manage models" }));
  expect(onOpenLibrary).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "All models" }));
  expect(onShow).toHaveBeenCalledWith(ALL_SECTION);
  expect(screen.getByRole("button", { name: "Show names" })).toBeTruthy();
});

it("counts matches only while searching", () => {
  const { rerender } = render(<Column />);
  expect(screen.getByRole("button", { name: "Pinned" }).textContent).toBe("Pinned");
  rerender(
    <Column
      matches={
        new Map([
          ["pinned", 2],
          ["all", 7],
        ])
      }
    />,
  );
  expect(screen.getByRole("button", { name: /Pinned/ }).textContent).toBe("Pinned2");
});
