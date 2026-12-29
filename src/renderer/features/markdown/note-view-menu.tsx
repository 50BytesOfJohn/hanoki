import type { ReactNode } from "react";

import { Button } from "@hanoki/ui/components/button";
import {
  Menu,
  MenuContent,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from "@hanoki/ui/components/menu";

import {
  isMarkdownMode,
  MARKDOWN_MODE_IDS,
  MARKDOWN_MODES,
  useMarkdownPane,
} from "./markdown-pane-context";

function NoteViewChoices({ label }: { label?: ReactNode }) {
  const { mode, setMode } = useMarkdownPane();
  return (
    <MenuRadioGroup
      value={mode}
      onValueChange={(next) => {
        if (typeof next === "string" && isMarkdownMode(next)) setMode(next);
      }}
    >
      {label ? <MenuGroupLabel>{label}</MenuGroupLabel> : null}
      {MARKDOWN_MODE_IDS.map((value) => (
        <MenuRadioItem key={value} value={value} closeOnSelect>
          {MARKDOWN_MODES[value].label}
        </MenuRadioItem>
      ))}
    </MenuRadioGroup>
  );
}

/** The view in use, as text in the status bar. A click offers the others. */
export function NoteViewMenu() {
  const { mode } = useMarkdownPane();
  return (
    <Menu>
      <MenuTrigger render={<Button variant="quiet" size="xs" />}>
        <span className="sr-only">Note view: </span>
        {MARKDOWN_MODES[mode].label}
      </MenuTrigger>
      <MenuContent side="top" align="end">
        <NoteViewChoices label="View" />
      </MenuContent>
    </Menu>
  );
}

/** The same choices one level down, for the menu on the note's title. */
export function NoteViewSubmenu() {
  return (
    <MenuSub>
      <MenuSubTrigger>View</MenuSubTrigger>
      <MenuSubContent>
        <NoteViewChoices />
      </MenuSubContent>
    </MenuSub>
  );
}
