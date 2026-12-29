import type { Editor } from "@tiptap/core";
import { CellSelection, isInTable, selectedRect } from "@tiptap/pm/tables";
import { useEditorState } from "@tiptap/react";
import {
  ArrowDown01Icon,
  Delete02Icon,
  DeleteColumnIcon,
  DeleteRowIcon,
  InsertColumnLeftIcon,
  InsertColumnRightIcon,
  InsertRowDownIcon,
  InsertRowUpIcon,
  TextAlignCenterIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@hanoki/ui/components/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@hanoki/ui/components/menu";
import { Toolbar, ToolbarButton, ToolbarSeparator } from "@hanoki/ui/components/toolbar";

import { FLOATING_PADDING, NoteMenu } from "./note-menu";

const ALIGNMENTS = [
  { id: "left", label: "Align left", icon: TextAlignLeftIcon },
  { id: "center", label: "Align center", icon: TextAlignCenterIcon },
  { id: "right", label: "Align right", icon: TextAlignRightIcon },
] as const;

/** Rows, columns and alignment for the table the cursor is in. It keeps to the page's right edge,
    where the line above rarely has words to cover. */
export function TableToolbar({ editor }: { editor: Editor }) {
  // The first row is the header, and Markdown has no table without one.
  const isHeader = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      isInTable(current.state) && selectedRect(current.state).top === 0,
  });
  const toText = () => editor.view.dom;
  return (
    <NoteMenu
      editor={editor}
      pluginKey="noteTableToolbar"
      updateDelay={0}
      options={{
        placement: "top-end",
        offset: 6,
        flip: { padding: FLOATING_PADDING },
        shift: { padding: FLOATING_PADDING },
      }}
      getReferencedVirtualElement={() => getTableElement(editor)}
      shouldShow={({ editor: current, state }) =>
        current.isEditable &&
        isInTable(state) &&
        (state.selection.empty || state.selection instanceof CellSelection)
      }
      className="z-20"
    >
      <Toolbar aria-label="Table">
        <Menu>
          <MenuTrigger
            render={
              <Button size="s" variant="ghost" iconEnd={ArrowDown01Icon}>
                Row
              </Button>
            }
          />
          <MenuContent finalFocus={toText}>
            <MenuItem
              icon={InsertRowUpIcon}
              disabled={isHeader}
              onSelect={() => editor.commands.addRowBefore()}
            >
              Add above
            </MenuItem>
            <MenuItem icon={InsertRowDownIcon} onSelect={() => editor.commands.addRowAfter()}>
              Add below
            </MenuItem>
            <MenuSeparator />
            <MenuItem
              icon={DeleteRowIcon}
              destructive
              disabled={isHeader}
              onSelect={() => editor.commands.deleteRow()}
            >
              Delete row
            </MenuItem>
          </MenuContent>
        </Menu>
        <Menu>
          <MenuTrigger
            render={
              <Button size="s" variant="ghost" iconEnd={ArrowDown01Icon}>
                Column
              </Button>
            }
          />
          <MenuContent finalFocus={toText}>
            <MenuItem
              icon={InsertColumnLeftIcon}
              onSelect={() => editor.commands.addColumnBefore()}
            >
              Add to the left
            </MenuItem>
            <MenuItem
              icon={InsertColumnRightIcon}
              onSelect={() => editor.commands.addColumnAfter()}
            >
              Add to the right
            </MenuItem>
            <MenuSeparator />
            {ALIGNMENTS.map(({ id, label, icon }) => (
              <MenuItem key={id} icon={icon} onSelect={() => alignColumns(editor, id)}>
                {label}
              </MenuItem>
            ))}
            <MenuSeparator />
            <MenuItem
              icon={DeleteColumnIcon}
              destructive
              onSelect={() => editor.commands.deleteColumn()}
            >
              Delete column
            </MenuItem>
          </MenuContent>
        </Menu>
        <ToolbarSeparator />
        <ToolbarButton
          icon={Delete02Icon}
          label="Delete table"
          onClick={() => editor.chain().focus().deleteTable().run()}
        />
      </Toolbar>
    </NoteMenu>
  );
}

function getTableElement(editor: Editor): Element | null {
  const { $from } = editor.state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    if ($from.node(depth).type.name !== "table") continue;
    const dom = editor.view.nodeDOM($from.before(depth));
    return dom instanceof Element ? dom : null;
  }
  return null;
}

/** Markdown aligns whole columns, so the header and every row go together. */
function alignColumns(editor: Editor, align: (typeof ALIGNMENTS)[number]["id"]): void {
  const { state, view } = editor;
  if (!isInTable(state)) return;
  const { map, tableStart, left, right } = selectedRect(state);
  const { tr } = state;
  for (let row = 0; row < map.height; row += 1) {
    for (let column = left; column < right; column += 1) {
      const pos = tableStart + map.map[row * map.width + column]!;
      tr.setNodeAttribute(pos, "align", align === "left" ? null : align);
    }
  }
  view.dispatch(tr);
}
