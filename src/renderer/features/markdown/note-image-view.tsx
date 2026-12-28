import * as React from "react";
import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import {
  ArrowExpand01Icon,
  ClosedCaptionIcon,
  Copy01Icon,
  Delete02Icon,
  ImageNotFound01Icon,
  LinkSquare02Icon,
  MoreHorizontalIcon,
  ResizeFieldIcon,
  TextIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@hanoki/ui/components/button";
import { Icon } from "@hanoki/ui/components/icon";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from "@hanoki/ui/components/menu";
import { Toolbar, ToolbarButton } from "@hanoki/ui/components/toolbar";
import { getAttachmentId } from "@shared/chat/attachments";
import { isWebLink } from "@shared/chat/media";

import { attachmentsApi } from "@/api/attachments";
import { toastManager } from "@/components/ui/toast";
import { openStoredFile } from "@/features/chat/attachments/stored-file";
import { showNotePicture } from "./note-picture-viewer";
import { useIsEditable } from "./use-is-editable";

const MIN_WIDTH = 80;
const SIZES = [
  { id: "small", label: "Small", width: 240 },
  { id: "medium", label: "Medium", width: 420 },
  { id: "large", label: "Large", width: 640 },
] as const;

type Field = "title" | "alt";

export function NoteImageView({
  node,
  editor,
  selected,
  getPos,
  updateAttributes,
  deleteNode,
}: ReactNodeViewProps) {
  const src = String(node.attrs["src"] ?? "");
  const alt = String(node.attrs["alt"] ?? "");
  const caption = String(node.attrs["title"] ?? "");
  const width = node.attrs["width"] as number | null;
  const isEditable = useIsEditable(editor);
  const frame = React.useRef<HTMLSpanElement>(null);
  const [dragWidth, setDragWidth] = React.useState<number | null>(null);
  const [editing, setEditing] = React.useState<Field | null>(null);
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const shownWidth = dragWidth ?? width;
  const canShow = /^(?:https?:|data:image\/|hanoki-file:|blob:)/i.test(src);

  const open = () => showNotePicture(editor, src);

  const startResize = (event: React.PointerEvent<HTMLElement>) => {
    const element = frame.current;
    if (!element || event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const startWidth = element.offsetWidth;
    const available = element.closest("p, td, th")?.clientWidth ?? startWidth;
    let next = startWidth;
    const onMove = (move: PointerEvent) => {
      next = Math.round(
        Math.min(available, Math.max(MIN_WIDTH, startWidth + move.clientX - startX)),
      );
      setDragWidth(next);
    };
    const finish = () => {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", finish);
      handle.removeEventListener("pointercancel", finish);
      setDragWidth(null);
      if (next !== startWidth) updateAttributes({ width: next });
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", finish);
    handle.addEventListener("pointercancel", finish);
  };

  const finishField = (field: Field, value: string, focusText: boolean) => {
    setEditing(null);
    const next = value.trim() || (field === "alt" ? "" : null);
    if (next !== (node.attrs[field] ?? (field === "alt" ? "" : null))) {
      updateAttributes({ [field]: next });
    }
    if (!focusText) return;
    const pos = getPos();
    if (pos !== undefined) editor.commands.focus(pos + 1);
  };

  if (!canShow || failedSrc === src) {
    return (
      <NodeViewWrapper as="span" data-prose="picture">
        <span data-prose="picture-missing" contentEditable={false}>
          <Icon icon={ImageNotFound01Icon} />
          <span>
            {alt || caption ? `“${alt || caption}” can't be shown` : "This picture can't be shown"}
          </span>
          {canShow ? (
            <Button size="s" variant="ghost" onClick={() => setFailedSrc(null)}>
              Try again
            </Button>
          ) : null}
        </span>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper as="span" data-prose="picture" contentEditable={false}>
      <span
        ref={frame}
        data-prose="picture-frame"
        data-sized={shownWidth ? "" : undefined}
        data-resizing={dragWidth === null ? undefined : ""}
        style={shownWidth ? { width: shownWidth } : undefined}
      >
        <img
          src={src}
          alt={alt}
          decoding="async"
          draggable={isEditable}
          data-drag-handle=""
          onError={() => setFailedSrc(src)}
          onClick={isEditable ? undefined : open}
          onDoubleClick={isEditable ? open : undefined}
        />
        {isEditable ? (
          <>
            <Toolbar aria-label="Picture" data-prose="picture-tools">
              <ToolbarButton icon={ArrowExpand01Icon} label="Open" onClick={open} />
              <Menu>
                <MenuTrigger
                  render={
                    <Button size="s" icon={MoreHorizontalIcon} label="More for this picture" />
                  }
                />
                <MenuContent>
                  <MenuItem icon={ClosedCaptionIcon} onSelect={() => setEditing("title")}>
                    {caption ? "Edit caption" : "Add a caption"}
                  </MenuItem>
                  <MenuItem icon={TextIcon} onSelect={() => setEditing("alt")}>
                    {alt ? "Edit description" : "Describe for screen readers"}
                  </MenuItem>
                  <MenuSub>
                    <MenuSubTrigger icon={ResizeFieldIcon}>Size</MenuSubTrigger>
                    <MenuSubContent>
                      <MenuRadioGroup
                        value={
                          SIZES.find((size) => size.width === width)?.id ??
                          (width ? "" : "original")
                        }
                        onValueChange={(id) =>
                          updateAttributes({
                            width: SIZES.find((size) => size.id === id)?.width ?? null,
                          })
                        }
                      >
                        {SIZES.map((size) => (
                          <MenuRadioItem key={size.id} value={size.id}>
                            {size.label}
                          </MenuRadioItem>
                        ))}
                        <MenuRadioItem value="original">Original</MenuRadioItem>
                      </MenuRadioGroup>
                    </MenuSubContent>
                  </MenuSub>
                  <MenuSeparator />
                  {getAttachmentId(src) ? (
                    <MenuItem icon={Copy01Icon} onSelect={() => copyPicture(src, width)}>
                      Copy picture
                    </MenuItem>
                  ) : null}
                  <MenuItem icon={LinkSquare02Icon} onSelect={() => openOriginal(src, alt)}>
                    {isWebLink(src) ? "Open in browser" : "Open in its app"}
                  </MenuItem>
                  <MenuSeparator />
                  <MenuItem icon={Delete02Icon} destructive onSelect={deleteNode}>
                    Delete
                  </MenuItem>
                </MenuContent>
              </Menu>
            </Toolbar>
            <span
              data-prose="picture-handle"
              aria-hidden
              onPointerDown={startResize}
              onDoubleClick={() => updateAttributes({ width: null })}
            />
          </>
        ) : null}
      </span>
      {editing ? (
        <PictureField
          key={editing}
          label={editing === "title" ? "Caption" : "Description"}
          placeholder={editing === "title" ? "Write a caption" : "What does this picture show?"}
          value={editing === "title" ? caption : alt}
          onDone={(value, focusText) => finishField(editing, value, focusText)}
        />
      ) : caption ? (
        <span
          data-prose="picture-caption"
          onClick={isEditable ? () => setEditing("title") : undefined}
        >
          {caption}
        </span>
      ) : selected && isEditable ? (
        <button
          type="button"
          data-prose="picture-caption"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setEditing("title")}
          style={{ textAlign: "start" }}
        >
          Add a caption
        </button>
      ) : null}
    </NodeViewWrapper>
  );
}

function PictureField({
  label,
  placeholder,
  value,
  onDone,
}: {
  label: string;
  placeholder: string;
  value: string;
  onDone: (value: string, focusText: boolean) => void;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  const isDone = React.useRef(false);
  // The menu that opened this gives the focus back first.
  React.useEffect(() => {
    const timer = setTimeout(() => ref.current?.focus({ preventScroll: true }), 30);
    return () => clearTimeout(timer);
  }, []);
  const finish = (next: string, focusText: boolean) => {
    if (isDone.current) return;
    isDone.current = true;
    onDone(next, focusText);
  };
  return (
    <input
      ref={ref}
      data-prose="picture-caption"
      aria-label={label}
      placeholder={placeholder}
      defaultValue={value}
      onBlur={(event) => finish(event.currentTarget.value, false)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Enter") {
          event.preventDefault();
          finish(event.currentTarget.value, true);
        }
        if (event.key === "Escape") finish(value, true);
      }}
    />
  );
}

export function copyPicture(src: string, width: number | null): void {
  const id = getAttachmentId(src);
  if (!id) return;
  // The HTML lets a note paste the same picture back, at its size.
  const image = document.createElement("img");
  image.setAttribute("src", src);
  if (width) image.setAttribute("width", String(width));
  attachmentsApi.copyPicture(id, image.outerHTML).catch(() => {
    toastManager.add({ type: "error", title: "This picture couldn't be copied" });
  });
}

function openOriginal(src: string, name: string): void {
  if (isWebLink(src)) window.open(src);
  else openStoredFile({ url: src, filename: name || "Picture" });
}

/** The picture that is selected as a whole, if one is. */
export function getSelectedPicture(editor: Editor): { src: string; width: number | null } | null {
  const { selection } = editor.state;
  if (!(selection instanceof NodeSelection) || selection.node.type.name !== "image") return null;
  const { src, width } = selection.node.attrs;
  return { src: String(src), width: width as number | null };
}
