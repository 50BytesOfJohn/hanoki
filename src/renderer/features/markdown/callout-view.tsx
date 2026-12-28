import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@hanoki/ui/components/button";
import { Icon } from "@hanoki/ui/components/icon";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@hanoki/ui/components/menu";
import type * as React from "react";
import { useState } from "react";

import { CALLOUT_KINDS, getCalloutKind, TOGGLE_KIND } from "./callout";
import { getCalloutIcon } from "./callout-icons";
import { deleteBlock } from "./note-blocks";
import { useIsEditable } from "./use-is-editable";

export function CalloutView({ node, editor, getPos, updateAttributes }: ReactNodeViewProps) {
  const isEditable = useIsEditable(editor);
  const kind = String(node.attrs["kind"]);
  const fold = String(node.attrs["fold"]);
  const isToggle = kind.toLowerCase() === TOGGLE_KIND;
  const { label, tone } = getCalloutKind(kind);
  const canFold = isToggle || fold !== "";
  // Reading a note never changes it, so what a reader opens there is only remembered here.
  const [readerFold, setReaderFold] = useState<string | null>(null);
  const isFolded = canFold && (isEditable ? fold : (readerFold ?? fold)) === "-";

  const setFold = (next: string) => {
    if (!isEditable) {
      setReaderFold(next);
      return;
    }
    const pos = getPos();
    if (pos === undefined) return;
    // Folding isn't writing: undo should bring back words, not an open toggle.
    editor.view.dispatch(
      editor.state.tr.setNodeAttribute(pos, "fold", next).setMeta("addToHistory", false),
    );
  };

  return (
    <NodeViewWrapper
      data-prose="callout"
      data-tone={isToggle ? undefined : tone}
      data-toggle={isToggle || undefined}
      data-folded={isFolded || undefined}
      data-untitled={node.child(0).content.size === 0 || undefined}
      style={
        { "--callout-label": JSON.stringify(isToggle ? "Toggle" : label) } as React.CSSProperties
      }
    >
      <span data-prose="callout-mark" contentEditable={false}>
        {isToggle ? (
          <FoldButton isFolded={isFolded} onFoldChange={setFold} />
        ) : isEditable ? (
          <Menu>
            <MenuTrigger
              render={<Button size="s" icon={getCalloutIcon(kind)} label={`Callout: ${label}`} />}
            />
            <MenuContent>
              <MenuRadioGroup
                value={getCalloutKind(kind).look}
                onValueChange={(next) => updateAttributes({ kind: next })}
              >
                {CALLOUT_KINDS.map((entry) => (
                  <MenuRadioItem key={entry.id} value={entry.id}>
                    {entry.label}
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
              <MenuSeparator />
              <MenuCheckboxItem
                value="fold"
                checked={canFold}
                onCheckedChange={(checked) => updateAttributes({ fold: checked ? "+" : "" })}
              >
                Can be folded
              </MenuCheckboxItem>
              <MenuSeparator />
              <MenuItem
                destructive
                onSelect={() => {
                  const pos = getPos();
                  if (pos !== undefined) deleteBlock(editor, { node, pos });
                }}
              >
                Delete
              </MenuItem>
            </MenuContent>
          </Menu>
        ) : (
          <span className="grid size-6 place-items-center">
            <Icon icon={getCalloutIcon(kind)} size={14} label={label} />
          </span>
        )}
      </span>
      {canFold && !isToggle ? (
        <span data-prose="callout-end" contentEditable={false}>
          <FoldButton isFolded={isFolded} onFoldChange={setFold} />
        </span>
      ) : null}
      <NodeViewContent data-prose="callout-content" />
    </NodeViewWrapper>
  );
}

function FoldButton({
  isFolded,
  onFoldChange,
}: {
  isFolded: boolean;
  onFoldChange: (fold: string) => void;
}) {
  return (
    <Button
      data-prose="callout-fold"
      size="s"
      icon={ArrowRight01Icon}
      label={isFolded ? "Open" : "Fold"}
      aria-expanded={!isFolded}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onFoldChange(isFolded ? "+" : "-")}
    />
  );
}
