import * as React from "react";
import { createCodePlugin, type HighlightOptions, type HighlightResult } from "@streamdown/code";
import { useIsCodeFenceIncomplete, type Components } from "streamdown";

import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
  CodeBlockWrapToggle,
  InlineCode,
  type CodeBlockLineVariant,
} from "@hanoki/ui/components/code-block";

import { hanokiCodeTheme } from "./code-theme";

type BundledLanguage = HighlightOptions["language"];

const codePlugin = createCodePlugin({ themes: [hanokiCodeTheme, hanokiCodeTheme] });

// Names people recognise, not file extensions (GUIDELINES.md, Voice).
const LANGUAGE_NAMES = new Map(
  Object.entries({
    bash: "Shell",
    c: "C",
    cpp: "C++",
    cs: "C#",
    csharp: "C#",
    css: "CSS",
    diff: "Changes",
    go: "Go",
    html: "HTML",
    java: "Java",
    javascript: "JavaScript",
    js: "JavaScript",
    json: "JSON",
    jsx: "JSX",
    kotlin: "Kotlin",
    latex: "LaTeX",
    markdown: "Markdown",
    md: "Markdown",
    php: "PHP",
    py: "Python",
    python: "Python",
    rb: "Ruby",
    ruby: "Ruby",
    rust: "Rust",
    rs: "Rust",
    sh: "Shell",
    shell: "Shell",
    sql: "SQL",
    swift: "Swift",
    toml: "TOML",
    ts: "TypeScript",
    tsx: "TSX",
    typescript: "TypeScript",
    xml: "XML",
    yaml: "YAML",
    yml: "YAML",
    zsh: "Shell",
  }),
);

// Fences that usually hold writing rather than code wrap by default.
const PROSE_LANGUAGES = new Set(["", "text", "txt", "plain", "plaintext", "markdown", "md"]);

function languageName(language: string) {
  if (PROSE_LANGUAGES.has(language) && !LANGUAGE_NAMES.has(language)) return "";
  return LANGUAGE_NAMES.get(language) ?? language;
}

function trimTrailingNewlines(code: string) {
  return code.replace(/\n+$/, "");
}

function useHighlightedCode(code: string, language: string, isIncomplete: boolean) {
  // SAFETY: supportsLanguage is the check; any string may be asked.
  const supported = language !== "" && codePlugin.supportsLanguage(language as BundledLanguage);
  const [result, setResult] = React.useState<HighlightResult | null>(null);

  React.useEffect(() => {
    if (!supported) {
      setResult(null);
      return;
    }
    let current = true;
    const sync = codePlugin.highlight(
      {
        code,
        // SAFETY: only reached when supportsLanguage(language) is true.
        language: language as BundledLanguage,
        themes: codePlugin.getThemes(),
        isIncomplete,
      },
      (next) => {
        if (current) setResult(next);
      },
    );
    if (sync) setResult(sync);
    return () => {
      current = false;
    };
  }, [code, language, isIncomplete, supported]);

  return supported ? result : null;
}

function diffVariant(line: string): CodeBlockLineVariant {
  if (line.startsWith("+") && !line.startsWith("+++")) return "added";
  if (line.startsWith("-") && !line.startsWith("---")) return "removed";
  return "default";
}

interface ChatCodeBlockProps {
  code: string;
  language: string;
  meta?: string;
}

const ChatCodeBlock = React.memo(function ChatCodeBlock({
  code: rawCode,
  language,
  meta,
}: ChatCodeBlockProps) {
  const isIncomplete = useIsCodeFenceIncomplete();
  const code = trimTrailingNewlines(rawCode);
  const result = useHighlightedCode(code, language, isIncomplete);
  // A start line in the fence (```ts startLine=40) means the lines are being referred to.
  const startLineMatch = meta?.match(/startLine=(\d+)/);
  const startLine = startLineMatch ? Math.max(1, Number.parseInt(startLineMatch[1], 10)) : null;
  const isDiff = language === "diff" || language === "patch";
  const plainLines = React.useMemo(() => code.split("\n"), [code]);

  return (
    <CodeBlock
      // not-prose: the reply's typography styles must not reach into the block.
      className="not-prose my-4"
      defaultWrap={PROSE_LANGUAGES.has(language)}
      data-language={language || undefined}
      aria-busy={isIncomplete || undefined}
    >
      <CodeBlockHeader>
        <CodeBlockTitle>{languageName(language)}</CodeBlockTitle>
        <CodeBlockActions>
          <CodeBlockWrapToggle />
          <CodeBlockCopyButton value={code} />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent lineNumbers={startLine !== null} startLine={startLine ?? 1}>
        {plainLines.map((line, index) => {
          const tokens = result?.tokens[index];
          return (
            <CodeBlockLine key={index} variant={isDiff ? diffVariant(line) : "default"}>
              {tokens
                ? tokens.map((token, tokenIndex) => (
                    <span key={tokenIndex} style={{ color: token.htmlStyle?.color ?? token.color }}>
                      {token.content}
                    </span>
                  ))
                : line}
            </CodeBlockLine>
          );
        })}
      </CodeBlockContent>
    </CodeBlock>
  );
});

function codeText(children: React.ReactNode): string {
  if (typeof children === "string") return children;
  if (Array.isArray(children)) return children.map(codeText).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(children)) {
    return codeText(children.props.children);
  }
  return "";
}

type MarkdownCodeProps = React.ComponentProps<"code"> & {
  node?: { properties?: { metastring?: string } };
  "data-block"?: string;
};

// Streamdown's `pre` marks fenced code with `data-block`; anything else is inline.
function MarkdownCode({ node, className, children, ...props }: MarkdownCodeProps) {
  if (!("data-block" in props)) {
    return <InlineCode>{children}</InlineCode>;
  }
  const language = className?.match(/language-(\S+)/)?.[1]?.toLowerCase() ?? "";
  return (
    <ChatCodeBlock
      code={codeText(children)}
      language={language}
      meta={node?.properties?.metastring}
    />
  );
}

export const CHAT_MARKDOWN_COMPONENTS: Components = {
  // SAFETY: Streamdown calls `code` with the hast node and its `pre`'s data-block mark.
  code: MarkdownCode as Components["code"],
};
