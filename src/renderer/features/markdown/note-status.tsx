import * as React from "react";
import { useDebouncedValue } from "@tanstack/react-pacer";
import type { MarkdownInfo } from "@shared/ipc";

import { Button } from "@hanoki/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverFact,
  PopoverFacts,
  PopoverTitle,
  PopoverTrigger,
} from "@hanoki/ui/components/popover";
import { ShellPortal } from "@/features/shell/shell-slots";
import { useWorkspaceStore } from "@/features/workspace/store";
import { getFocusedPane } from "@/features/workspace/store/layout-tree";
import { getNoteCounts, getNoteStats, getReadingMinutes, type NoteCounts } from "./note-stats";
import { NoteViewMenu } from "./note-view-menu";

const COUNT_DELAY_MS = 300;

interface NoteStatusProps {
  note: MarkdownInfo;
  markdown: string;
}

/** Fills the status bar while this note's pane is focused: its view, then its length. Notes
 * behind it count nothing. */
export function NoteStatusSlot({ paneId, ...props }: NoteStatusProps & { paneId: string }) {
  const isFocused = useWorkspaceStore((state) => {
    const tab = state.tabs.find((candidate) => candidate.id === state.activeTabId);
    return tab !== undefined && getFocusedPane(tab).id === paneId;
  });
  return isFocused ? (
    <ShellPortal name="status-bar">
      <NoteViewMenu />
      <NoteStatus {...props} />
    </ShellPortal>
  ) : null;
}

/** How long the note is, and on a click everything else that can be counted in it. */
export function NoteStatus({ note, markdown }: NoteStatusProps) {
  const [settledMarkdown] = useDebouncedValue(markdown, { wait: COUNT_DELAY_MS });
  const counts = React.useMemo(() => getNoteCounts(settledMarkdown), [settledMarkdown]);

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="quiet" size="xs" className="tabular-nums" />}>
        <span>{pluralize(counts.lines, "line")}</span>
        <span aria-hidden>·</span>
        <span>{pluralize(counts.words, "word")}</span>
      </PopoverTrigger>
      <PopoverContent side="top" align="end">
        <PopoverTitle>Note statistics</PopoverTitle>
        <NoteFacts note={note} markdown={settledMarkdown} counts={counts} />
      </PopoverContent>
    </Popover>
  );
}

// Mounted only while the popover is open: reading the Markdown is the costly part.
function NoteFacts({ note, markdown, counts }: NoteStatusProps & { counts: NoteCounts }) {
  const stats = React.useMemo(() => getNoteStats(markdown), [markdown]);
  const minutes = getReadingMinutes(counts.words);
  // What a note may well not have shows only once it does.
  const structure = [
    ["Headings", stats.headings],
    ["List items", stats.listItems],
    ["Quotes", stats.quotes],
    ["Code blocks", stats.codeBlocks],
    ["Tables", stats.tables],
    ["Images", stats.images],
    ["Links", stats.links],
    ["Links to notes", stats.noteLinks],
  ] as const;

  return (
    <>
      <PopoverFacts>
        <PopoverFact label="Lines">{counts.lines.toLocaleString()}</PopoverFact>
        <PopoverFact label="Words">{counts.words.toLocaleString()}</PopoverFact>
        <PopoverFact label="Characters">{stats.characters.toLocaleString()}</PopoverFact>
        <PopoverFact label="Without spaces">
          {stats.charactersWithoutSpaces.toLocaleString()}
        </PopoverFact>
        <PopoverFact label="Sentences">{stats.sentences.toLocaleString()}</PopoverFact>
        <PopoverFact label="Paragraphs">{stats.paragraphs.toLocaleString()}</PopoverFact>
        <PopoverFact label="Reading time">{minutes.toLocaleString()} min</PopoverFact>
      </PopoverFacts>
      {stats.tasks > 0 || structure.some(([, count]) => count > 0) ? (
        <PopoverFacts>
          {structure.map(([label, count]) =>
            count > 0 ? (
              <PopoverFact key={label} label={label}>
                {count.toLocaleString()}
              </PopoverFact>
            ) : null,
          )}
          {stats.tasks > 0 ? (
            <PopoverFact label="Tasks done">
              {stats.tasksDone.toLocaleString()} of {stats.tasks.toLocaleString()}
            </PopoverFact>
          ) : null}
        </PopoverFacts>
      ) : null}
      <PopoverFacts>
        <PopoverFact label="Created">{dateFormatter.format(note.createdAt)}</PopoverFact>
        <PopoverFact label="Edited">{dateFormatter.format(note.updatedAt)}</PopoverFact>
      </PopoverFacts>
    </>
  );
}

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function pluralize(count: number, noun: string): string {
  return `${count.toLocaleString()} ${noun}${count === 1 ? "" : "s"}`;
}
