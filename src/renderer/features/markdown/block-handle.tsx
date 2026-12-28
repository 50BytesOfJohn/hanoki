import * as React from "react";
import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { DragHandle } from "@tiptap/extension-drag-handle-react";
import {
  ArrowDown02Icon,
  ArrowUp02Icon,
  Copy01Icon,
  Copy02Icon,
  Delete02Icon,
  DragDropVerticalIcon,
  Exchange01Icon,
  PlusSignIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@hanoki/ui/components/button";
import {
  createMenuController,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from "@hanoki/ui/components/menu";

import { CALLOUT_NODE, CALLOUT_TITLE_NODE } from "./callout";
import {
  BLOCK_TYPES,
  deleteBlock,
  duplicateBlock,
  moveBlock,
  turnInto,
  type BlockAt,
} from "./note-blocks";

// A quote, a table and a callout's title are held as a whole, not line by line.
const HELD_WHOLE = new Set(["blockquote", "tableCell", "tableHeader"]);
const NESTED = {
  edgeDetection: "none" as const,
  rules: [
    {
      id: "heldWhole",
      evaluate: ({ node, parent }: { node: ProseMirrorNode; parent: ProseMirrorNode | null }) =>
        node.type.name === CALLOUT_TITLE_NODE || HELD_WHOLE.has(parent?.type.name ?? "") ? 1000 : 0,
    },
  ],
};
const POSITION = { placement: "left-start" as const, strategy: "absolute" as const };

/** What stands beside the block under the pointer: + for a new one, and a grip to drag or act on it. */
export function BlockHandle({ editor }: { editor: Editor }) {
  const [menu] = React.useState(() => createMenuController());
  const blockRef = React.useRef<BlockAt | null>(null);
  const [block, setBlock] = React.useState<BlockAt | null>(null);
  const [isListItem, setIsListItem] = React.useState(false);

  const onNodeChange = React.useCallback(
    ({ node, pos }: { node: BlockAt["node"] | null; pos: number }) => {
      blockRef.current = node && pos >= 0 ? { node, pos } : null;
      if (node) setIsListItem(node.type.name === "listItem");
    },
    [],
  );
  const lock = (locked: boolean) => {
    editor.view.dispatch(editor.state.tr.setMeta("lockDragHandle", locked));
  };
  const current = (): BlockAt | null => {
    const target = blockRef.current;
    const node = target && editor.state.doc.nodeAt(target.pos);
    return node ? { node, pos: target.pos } : null;
  };

  return (
    <DragHandle
      editor={editor}
      nested={NESTED}
      computePositionConfig={POSITION}
      onNodeChange={onNodeChange}
      className="z-10"
    >
      {/* A list's marker stands outside its item, so the handle goes further out. */}
      <div
        className={
          isListItem ? "flex -translate-x-5 items-center pe-1.5" : "flex items-center pe-1.5"
        }
      >
        <Button
          size="s"
          icon={PlusSignIcon}
          label="Add below"
          className="w-5 text-hk-muted"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => addBelow(editor, current())}
        />
        <Button
          size="s"
          icon={DragDropVerticalIcon}
          label="Drag to move, click for more"
          className="w-5 cursor-grab text-hk-muted active:cursor-grabbing"
          onClick={(event) => {
            const target = current();
            if (!target) return;
            setBlock(target);
            selectBlock(editor, target);
            lock(true);
            void menu.open({ anchor: event.currentTarget as HTMLElement });
          }}
        />
      </div>
      <Menu
        controller={menu}
        onOpenChange={(open) => {
          if (!open) lock(false);
        }}
      >
        <MenuContent
          aria-label="Block"
          align="start"
          side="bottom"
          finalFocus={() => editor.view.dom}
        >
          {block ? <BlockMenuItems editor={editor} block={block} /> : null}
        </MenuContent>
      </Menu>
    </DragHandle>
  );
}

function BlockMenuItems({ editor, block }: { editor: Editor; block: BlockAt }) {
  const { node, pos } = block;
  const hasWords = node.isTextblock ? node.type.name !== "markdownSource" : false;
  const isItem = node.type.name === "listItem" || node.type.name === "taskItem";
  const isOnlyPictures =
    node.childCount > 0 && node.content.content.every((child) => child.type.name === "image");
  const canTurn =
    (hasWords && !isOnlyPictures) ||
    isItem ||
    [CALLOUT_NODE, "blockquote"].includes(node.type.name);
  const turn = (id: string) => {
    // Into the block's own words, so only this block is turned.
    const inside = TextSelection.near(editor.state.doc.resolve(pos + 1), 1);
    editor.view.dispatch(editor.state.tr.setSelection(inside));
    turnInto(editor, id);
  };
  return (
    <>
      {canTurn ? (
        <>
          <MenuSub>
            <MenuSubTrigger icon={Exchange01Icon}>Turn into</MenuSubTrigger>
            <MenuSubContent>
              {BLOCK_TYPES.map((type) => (
                <MenuItem key={type.id} icon={type.icon} onSelect={() => turn(type.id)}>
                  {type.label}
                </MenuItem>
              ))}
            </MenuSubContent>
          </MenuSub>
          <MenuSeparator />
        </>
      ) : null}
      <MenuItem icon={Copy01Icon} onSelect={() => copyBlock(editor, block)}>
        Copy
      </MenuItem>
      <MenuItem icon={Copy02Icon} shortcut="mod+d" onSelect={() => duplicateBlock(editor, block)}>
        Duplicate
      </MenuItem>
      <MenuItem
        icon={ArrowUp02Icon}
        shortcut="mod+shift+up"
        onSelect={() => moveBlock(editor, block, -1)}
      >
        Move up
      </MenuItem>
      <MenuItem
        icon={ArrowDown02Icon}
        shortcut="mod+shift+down"
        onSelect={() => moveBlock(editor, block, 1)}
      >
        Move down
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon={Delete02Icon} destructive onSelect={() => deleteBlock(editor, block)}>
        Delete
      </MenuItem>
    </>
  );
}

function selectBlock(editor: Editor, { node, pos }: BlockAt): void {
  if (!NodeSelection.isSelectable(node)) return;
  editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, pos)));
}

function copyBlock(editor: Editor, block: BlockAt): void {
  selectBlock(editor, block);
  editor.view.focus();
  document.execCommand("copy");
}

/** An empty line under the block with the menu of blocks open on it. */
function addBelow(editor: Editor, block: BlockAt | null): void {
  if (!block) return;
  const { node, pos } = block;
  const { tr, schema } = editor.state;
  const paragraph = schema.nodes["paragraph"]!;
  const isEmptyLine = node.type === paragraph && node.content.size === 0;
  const isItem = node.type.name === "listItem" || node.type.name === "taskItem";
  const at = isEmptyLine ? pos : pos + node.nodeSize;
  if (!isEmptyLine)
    tr.insert(at, isItem ? node.type.create(null, paragraph.create()) : paragraph.create());
  tr.setSelection(TextSelection.near(tr.doc.resolve(at + 1), 1));
  tr.insertText("/");
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}
