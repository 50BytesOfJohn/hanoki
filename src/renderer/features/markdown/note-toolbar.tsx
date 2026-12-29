import * as React from "react";
import type { Editor } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { useEditorState } from "@tiptap/react";
import type { BubbleMenuProps } from "@tiptap/react/menus";
import {
  ArrowDown01Icon,
  Copy01Icon,
  HighlighterIcon,
  Link01Icon,
  LinkSquare02Icon,
  PencilEdit02Icon,
  SourceCodeIcon,
  TextBoldIcon,
  TextItalicIcon,
  TextStrikethroughIcon,
  Unlink01Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@hanoki/ui/components/button";
import { Input } from "@hanoki/ui/components/input";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@hanoki/ui/components/menu";
import { Toggle } from "@hanoki/ui/components/toggle";
import { Toolbar, ToolbarButton, ToolbarSeparator } from "@hanoki/ui/components/toolbar";

import { BLOCK_TYPES, getActiveBlockType, turnInto } from "./note-blocks";
import { EDIT_LINK, getLinkAtCursor, openLink, requestLinkEdit, toLinkAddress } from "./note-links";
import { FLOATING_PADDING, NoteMenu } from "./note-menu";

const MARKS = [
  { name: "bold", label: "Bold", icon: TextBoldIcon, shortcut: "mod+b" },
  { name: "italic", label: "Italic", icon: TextItalicIcon, shortcut: "mod+i" },
  { name: "strike", label: "Strikethrough", icon: TextStrikethroughIcon, shortcut: "mod+shift+s" },
  { name: "code", label: "Code", icon: SourceCodeIcon, shortcut: "mod+e" },
  { name: "highlight", label: "Highlight", icon: HighlighterIcon, shortcut: "mod+shift+h" },
] as const;

const FLOATING: BubbleMenuProps["options"] = {
  placement: "top",
  offset: 8,
  flip: { padding: FLOATING_PADDING },
  shift: { padding: FLOATING_PADDING },
  hide: true,
};

/** What can be done to the words that are selected. */
export function SelectionToolbar({ editor }: { editor: Editor }) {
  const [isEditingLink, setIsEditingLink] = React.useState(false);

  React.useEffect(() => {
    const onTransaction = ({
      transaction,
    }: {
      transaction: { getMeta: (key: string) => unknown; selectionSet: boolean };
    }) => {
      if (transaction.getMeta(EDIT_LINK)) setIsEditingLink(true);
      else if (transaction.selectionSet) setIsEditingLink(false);
    };
    editor.on("transaction", onTransaction);
    return () => {
      editor.off("transaction", onTransaction);
    };
  }, [editor]);

  return (
    <NoteMenu
      editor={editor}
      pluginKey="noteSelectionToolbar"
      updateDelay={120}
      options={FLOATING}
      shouldShow={shouldShowToolbar}
      className="z-30"
    >
      {isEditingLink ? (
        <LinkForm editor={editor} onDone={() => setIsEditingLink(false)} />
      ) : (
        <FormattingToolbar editor={editor} />
      )}
    </NoteMenu>
  );
}

const shouldShowToolbar: BubbleMenuProps["shouldShow"] = ({ editor, state }) => {
  const { selection } = state;
  if (!editor.isEditable || selection.empty || !(selection instanceof TextSelection)) return false;
  if (editor.isActive("codeBlock") || editor.isActive("markdownSource")) return false;
  return state.doc.textBetween(selection.from, selection.to, " ", " ").trim().length > 0;
};

function FormattingToolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      block: getActiveBlockType(current).id,
      isLink: current.isActive("link"),
      canTurn: !current.isActive("table"),
      marks: MARKS.filter((mark) => current.isActive(mark.name))
        .map((mark) => mark.name)
        .join(" "),
    }),
  });
  const block = BLOCK_TYPES.find((type) => type.id === state.block)!;
  const active = state.marks.split(" ");
  return (
    <Toolbar aria-label="Formatting">
      {state.canTurn ? (
        <>
          <Menu>
            <MenuTrigger
              render={
                <Button
                  size="s"
                  variant="ghost"
                  iconEnd={ArrowDown01Icon}
                  aria-label={`Turn into, now ${block.label}`}
                >
                  {block.label}
                </Button>
              }
            />
            <MenuContent finalFocus={() => editor.view.dom}>
              {BLOCK_TYPES.map((type) => (
                <MenuItem key={type.id} icon={type.icon} onSelect={() => turnInto(editor, type.id)}>
                  {type.label}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
          <ToolbarSeparator />
        </>
      ) : null}
      {MARKS.map(({ name, label, icon, shortcut }) => (
        <Toggle
          key={name}
          size="s"
          icon={icon}
          label={label}
          shortcut={shortcut}
          pressed={active.includes(name)}
          onPressedChange={() => editor.chain().focus().toggleMark(name).run()}
        />
      ))}
      <ToolbarSeparator />
      <Toggle
        size="s"
        icon={Link01Icon}
        label={state.isLink ? "Edit link" : "Link"}
        shortcut="mod+k"
        pressed={state.isLink}
        onPressedChange={() => requestLinkEdit(editor)}
      />
    </Toolbar>
  );
}

function LinkForm({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const [current] = React.useState(() => String(editor.getAttributes("link")["href"] ?? ""));
  const [value, setValue] = React.useState(current);
  const [isInvalid, setIsInvalid] = React.useState(false);
  const field = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const input = field.current?.querySelector("input");
    input?.focus({ preventScroll: true });
    input?.select();
  }, []);

  const finish = () => {
    onDone();
    editor.commands.focus(undefined, { scrollIntoView: false });
  };
  const apply = () => {
    if (!value.trim()) {
      editor.chain().unsetLink().run();
      finish();
      return;
    }
    // An address that was in the note may be of a kind Hanoki wouldn't make.
    const href = value.trim() === current ? current : toLinkAddress(value);
    if (!href) {
      setIsInvalid(true);
      return;
    }
    const { to } = editor.state.selection;
    editor.chain().setLink({ href }).setTextSelection(to).unsetMark("link").run();
    finish();
  };

  return (
    <div
      ref={field}
      className="flex w-80 items-center gap-2 rounded-hk-xl bg-hk-glass p-1 shadow-hk-pop backdrop-blur-[24px]"
    >
      <Input
        size="s"
        aria-label="Link address"
        aria-invalid={isInvalid || undefined}
        placeholder="Paste or type a link"
        className="min-w-0 flex-1"
        value={value}
        onChange={(event) => {
          setValue(event.currentTarget.value);
          setIsInvalid(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            apply();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            finish();
          }
        }}
      />
      <Button size="s" variant="primary" onClick={apply}>
        {current && !value.trim() ? "Remove" : "Link"}
      </Button>
    </div>
  );
}

/** The link under the cursor: where it goes, and what can be done with it. */
export function LinkToolbar({ editor }: { editor: Editor }) {
  const link = useEditorState({
    editor,
    selector: ({ editor: current }) => getLinkAtCursor(current),
  });
  return (
    <NoteMenu
      editor={editor}
      pluginKey="noteLinkToolbar"
      updateDelay={0}
      options={{ ...FLOATING, placement: "bottom-start" }}
      shouldShow={({ editor: current }) => current.isEditable && getLinkAtCursor(current) !== null}
      className="z-30"
    >
      {link ? (
        <Toolbar aria-label="Link">
          <ToolbarButton
            onClick={() => openLink(link.href, editor.state.doc.textBetween(link.from, link.to))}
            iconEnd={LinkSquare02Icon}
            aria-label={`Open ${link.href}`}
          >
            <span className="max-w-64 truncate font-normal">
              {link.href.startsWith("hanoki-file:")
                ? "Open file"
                : link.href.replace(/^(?:https?:\/\/(?:www\.)?|mailto:)/, "")}
            </span>
          </ToolbarButton>
          <ToolbarSeparator />
          <ToolbarButton
            icon={PencilEdit02Icon}
            label="Edit"
            shortcut="mod+k"
            onClick={() => requestLinkEdit(editor)}
          />
          <ToolbarButton
            icon={Copy01Icon}
            label="Copy link"
            onClick={() => void navigator.clipboard.writeText(link.href)}
          />
          <ToolbarButton
            icon={Unlink01Icon}
            label="Remove link"
            onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}
          />
        </Toolbar>
      ) : null}
    </NoteMenu>
  );
}
