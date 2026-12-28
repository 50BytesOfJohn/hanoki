import * as React from "react";
import { Extension, type Editor, type Range } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import Suggestion, { type SuggestionProps } from "@tiptap/suggestion";
import {
  Attachment01Icon,
  Calendar03Icon,
  Image01Icon,
  Link01Icon,
  MinusSignIcon,
  Table01Icon,
} from "@hugeicons/core-free-icons";
import {
  CaretMenu,
  CaretMenuGroup,
  CaretMenuItem,
  useCaretMenu,
} from "@hanoki/ui/components/caret-menu";
import type { IconSvgElement } from "@hanoki/ui/components/icon";

import { CALLOUT_KINDS } from "./callout";
import { getCalloutIcon } from "./callout-icons";
import { renderCaretMenu, type CaretMenuHandle } from "./caret-suggestion";
import { BLOCK_TYPES, insertBlock, turnInto } from "./note-blocks";
import { chooseFiles } from "./note-upload";

interface SlashItem {
  id: string;
  label: string;
  icon: IconSvgElement;
  hint?: string;
  keywords: string;
  /** Only shown once something is typed, so the menu stays short. */
  isExtra?: boolean;
  run: (editor: Editor) => void;
}

interface SlashGroup {
  label: string;
  items: SlashItem[];
}

const GROUPS: readonly SlashGroup[] = [
  {
    label: "Blocks",
    items: BLOCK_TYPES.map((type) => ({ ...type, run: (editor) => turnInto(editor, type.id) })),
  },
  {
    label: "Insert",
    items: [
      {
        id: "image",
        label: "Picture",
        icon: Image01Icon,
        keywords: "image photo upload img",
        run: (editor) => chooseFiles(editor, "image/*,.heic,.heif"),
      },
      {
        id: "file",
        label: "File",
        icon: Attachment01Icon,
        keywords: "attachment upload pdf video audio document",
        run: (editor) => chooseFiles(editor),
      },
      {
        id: "table",
        label: "Table",
        icon: Table01Icon,
        keywords: "grid rows columns",
        run: insertTable,
      },
      {
        id: "divider",
        label: "Divider",
        icon: MinusSignIcon,
        hint: "---",
        keywords: "line separator horizontal rule hr",
        run: (editor) => insertBlock(editor, editor.schema.nodes["horizontalRule"]!.create()),
      },
      {
        id: "note",
        label: "Link to a note",
        icon: Link01Icon,
        hint: "[[",
        keywords: "wikilink page mention",
        run: (editor) => editor.chain().focus().insertContent("[[").run(),
      },
      {
        id: "date",
        label: "Today's date",
        icon: Calendar03Icon,
        keywords: "day now time today",
        run: (editor) => editor.chain().focus().insertContent(`${formatToday()} `).run(),
      },
      ...CALLOUT_KINDS.slice(1).map(({ id, label }): SlashItem => ({
        id: `callout-${id}`,
        label: `${label} callout`,
        icon: getCalloutIcon(id),
        keywords: `callout box ${id}`,
        isExtra: true,
        run: (editor) => {
          turnInto(editor, "callout");
          editor.commands.updateAttributes("callout", { kind: id });
        },
      })),
    ],
  },
];

function formatToday(): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(new Date());
}

function insertTable(editor: Editor): void {
  const { table, tableRow, tableHeader, tableCell, paragraph } = editor.schema.nodes;
  const row = (cell: typeof tableCell) =>
    tableRow!.create(
      null,
      [0, 1, 2].map(() => cell!.create(null, paragraph!.create())),
    );
  insertBlock(editor, table!.create(null, [row(tableHeader), row(tableCell), row(tableCell)]));
}

/** Names that start with what was typed come first, then words in them, then other names. */
export function filterSlashGroups(query: string): SlashGroup[] {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.isExtra),
    }));
  }
  const rank = (item: SlashItem): number => {
    const label = item.label.toLowerCase();
    if (label.startsWith(needle) || item.hint === needle) return 0;
    if (label.split(/[\s-]+/).some((word) => word.startsWith(needle))) return 1;
    if (label.replace(/\s/g, "").startsWith(needle.replace(/\s/g, ""))) return 1;
    return item.keywords.split(" ").some((word) => word.startsWith(needle)) ? 2 : 3;
  };
  const items = GROUPS.flatMap((group) => group.items)
    .map((item) => ({ item, rank: rank(item) }))
    .filter((entry) => entry.rank < 3)
    .sort((left, right) => left.rank - right.rank)
    .map(({ item }) => item);
  return items.length > 0 ? [{ label: "Matches", items }] : [];
}

function SlashMenu({
  query,
  command,
  ref,
}: SuggestionProps<null, SlashItem> & { ref?: React.Ref<CaretMenuHandle> }) {
  const groups = React.useMemo(() => filterSlashGroups(query), [query]);
  const items = groups.flatMap((group) => group.items);
  const menu = useCaretMenu({
    values: items.map((item) => item.id),
    onChoose: (id) => {
      const item = items.find((entry) => entry.id === id);
      if (item) command(item);
    },
  });
  React.useImperativeHandle(ref, () => ({ onKeyDown: menu.onKeyDown }));
  if (items.length === 0) return null;
  return (
    <CaretMenu aria-label="Blocks" {...menu.props}>
      {groups.map((group) => (
        <CaretMenuGroup key={group.label} label={group.label}>
          {group.items.map((item) => (
            <CaretMenuItem key={item.id} value={item.id} icon={item.icon} hint={item.hint}>
              {item.label}
            </CaretMenuItem>
          ))}
        </CaretMenuGroup>
      ))}
    </CaretMenu>
  );
}

/** “/” at the start of a line or after a space opens everything a note can hold. */
export const SlashCommands = Extension.create({
  name: "noteSlashCommands",
  addProseMirrorPlugins() {
    return [
      Suggestion<null, SlashItem>({
        editor: this.editor,
        pluginKey: new PluginKey("noteSlashCommands"),
        char: "/",
        allowSpaces: true,
        decorationClass: "suggestion",
        items: () => [null],
        allow: ({ state, range, editor }) => {
          const { parent } = state.doc.resolve(range.from);
          return editor.isEditable && !parent.type.spec.code && !editor.isActive("code");
        },
        shouldShow: ({ query }) => filterSlashGroups(query).length > 0 && !query.startsWith(" "),
        command: ({ editor, range, props }) => runSlashItem(editor, range, props),
        render: renderCaretMenu(SlashMenu as Parameters<typeof renderCaretMenu>[0]),
      }),
    ];
  },
});

function runSlashItem(editor: Editor, range: Range, item: SlashItem): void {
  editor.chain().focus().deleteRange(range).run();
  // Nothing but text and pictures fits in a table's cell.
  if (editor.isActive("table") && !["image", "note", "date", "file"].includes(item.id)) return;
  item.run(editor);
}
