import type { ComponentProps } from "react";
import {
  formatReasoningEffort,
  getEffortBarLevels,
  type ReasoningEffort,
} from "@shared/models/reasoning";

import { MenuContent, MenuRadioGroup, MenuRadioItem } from "@hanoki/ui/components/menu";

/**
 * Every thinking level as a word with its key (DECISIONS.md, Model picker and thinking: List).
 * A tick marks the level in use; ⌫ is Default, 0 is Off, then 1, 2, 3 up the levels. Shared by
 * the composer's thinking button and the list beside the model picker, so the two agree.
 */
export function ThinkingMenuContent({
  offered,
  value,
  onChoose,
  ...props
}: Omit<ComponentProps<typeof MenuContent>, "onKeyDown" | "children"> & {
  offered: readonly ReasoningEffort[];
  value: ReasoningEffort | null;
  onChoose: (effort: ReasoningEffort | null) => void;
}) {
  const levels: (ReasoningEffort | null)[] = [null, ...offered];
  const steps = getEffortBarLevels(offered);
  const keyOf = (level: ReasoningEffort | null) =>
    level === null ? "⌫" : level === "none" ? "0" : String(steps.indexOf(level) + 1);

  return (
    <MenuContent
      {...props}
      onKeyDown={(event) => {
        const key = event.key === "Backspace" ? "⌫" : event.key;
        const level = levels.find((candidate) => keyOf(candidate) === key);
        if (level === undefined) return;
        event.preventDefault();
        onChoose(level);
      }}
    >
      <MenuRadioGroup value={value ?? "default"}>
        {levels.map((level) => (
          <MenuRadioItem
            key={level ?? "default"}
            value={level ?? "default"}
            shortcut={keyOf(level)}
            // Not the group's change: the ticked level is a choice too, and wouldn't report one.
            // The menu runs an item on Enter and Space without a click.
            onClick={() => onChoose(level)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              onChoose(level);
            }}
          >
            {formatReasoningEffort(level)}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </MenuContent>
  );
}
