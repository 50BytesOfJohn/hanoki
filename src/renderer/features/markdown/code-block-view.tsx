import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@hanoki/ui/components/button";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@hanoki/ui/components/code-block";
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@hanoki/ui/components/menu";

import { LANGUAGE_NAMES, languageName, PROSE_LANGUAGES } from "@/features/chat/code-highlight";
import { useIsEditable } from "./use-is-editable";

const PLAIN = "plain";

/** Each language once, by its longest name in Markdown: “python”, not “py”. */
const LANGUAGES = [
  ...new Map(
    [...LANGUAGE_NAMES]
      .sort(([left], [right]) => left.length - right.length)
      .map(([id, name]) => [name, { id, name }]),
  ).values(),
].sort((left, right) => left.name.localeCompare(right.name));

export function CodeBlockView({ node, editor, updateAttributes }: ReactNodeViewProps) {
  const isEditable = useIsEditable(editor);
  const language = String(node.attrs["language"] ?? "").toLowerCase();
  const name = languageName(language) || "Plain text";
  const current = LANGUAGES.find((entry) => entry.name === name)?.id ?? (language || PLAIN);
  return (
    <NodeViewWrapper data-prose="code" data-wrapped={PROSE_LANGUAGES.has(language) || undefined}>
      <CodeBlock>
        <CodeBlockHeader contentEditable={false}>
          {isEditable ? (
            <Menu>
              <MenuTrigger
                render={
                  <Button
                    variant="quiet"
                    size="s"
                    iconEnd={ArrowDown01Icon}
                    aria-label={`Language: ${name}`}
                    className="-ms-2"
                  >
                    {name}
                  </Button>
                }
              />
              <MenuContent className="max-h-80 overflow-y-auto">
                <MenuRadioGroup
                  value={current}
                  onValueChange={(next) =>
                    updateAttributes({ language: next === PLAIN ? null : next })
                  }
                >
                  <MenuRadioItem value={PLAIN}>Plain text</MenuRadioItem>
                  {LANGUAGES.map((entry) => (
                    <MenuRadioItem key={entry.id} value={entry.id}>
                      {entry.name}
                    </MenuRadioItem>
                  ))}
                </MenuRadioGroup>
              </MenuContent>
            </Menu>
          ) : (
            <CodeBlockTitle>{name}</CodeBlockTitle>
          )}
          <CodeBlockActions>
            <CodeBlockCopyButton value={node.textContent} />
          </CodeBlockActions>
        </CodeBlockHeader>
        <pre spellCheck={false} dir="ltr">
          <NodeViewContent<"code"> as="code" />
        </pre>
      </CodeBlock>
    </NodeViewWrapper>
  );
}
