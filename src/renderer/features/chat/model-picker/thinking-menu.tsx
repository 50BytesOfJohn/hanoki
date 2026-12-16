import type { ComponentProps } from "react";
import {
  formatReasoningEffort,
  getEffortBarLevels,
  type ReasoningEffort,
} from "@shared/models/reasoning";

import { MenuContent, MenuRadioGroup, MenuRadioItem } from "@hanoki/ui/components/menu";

/**
 * Every thinking level as a word with its key (DECISIONS.md, Model picker and thinking: List).
 * The seal marks the level in use; ⌫ is Default, 0 is Off, then 1, 2, 3 up the levels. Shared by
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
      <MenuRadioGroup
        value={value ?? "default"}
        onValueChange={(next) => onChoose(next === "default" ? null : (next as ReasoningEffort))}
      >
        {levels.map((level) => (
          <MenuRadioItem
            key={level ?? "default"}
            value={level ?? "default"}
            shortcut={keyOf(level)}
          >
            {formatReasoningEffort(level)}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </MenuContent>
  );
}
