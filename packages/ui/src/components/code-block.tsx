// Code block (DECISIONS.md, Code blocks): one soft ground in the page, no edge, no box inside it.
// A header carries the language and the actions; the code sits on the same ground under it.
// <CodeBlock>
//   <CodeBlockHeader>
//     <CodeBlockTitle>TypeScript</CodeBlockTitle>
//     <CodeBlockActions><CodeBlockWrapToggle /><CodeBlockCopyButton value={code} /></CodeBlockActions>
//   </CodeBlockHeader>
//   <CodeBlockContent lineNumbers>{lines.map((l, i) => <CodeBlockLine key={i}>{l}</CodeBlockLine>)}</CodeBlockContent>
// </CodeBlock>
// Lines: default, added, removed (diffs). Wrap: off for code, on for prose; the toggle shows only
// when a line is too long or wrapping is on. `InlineCode` is code inside running text.
import { Copy01Icon, TextWrapIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react";

import { cn } from "../lib/cn";
import { Button } from "./button";

type CodeBlockContextValue = {
  wrap: boolean;
  setWrap: (wrap: boolean) => void;
  overflowing: boolean;
  setOverflowing: (overflowing: boolean) => void;
};

const CodeBlockContext = createContext<CodeBlockContextValue | null>(null);

function useCodeBlock() {
  const context = useContext(CodeBlockContext);
  if (!context) throw new Error("CodeBlock parts must be inside <CodeBlock>.");
  return context;
}

type CodeBlockProps = ComponentProps<"div"> & {
  wrap?: boolean;
  defaultWrap?: boolean;
  onWrapChange?: (wrap: boolean) => void;
};

function CodeBlock({
  wrap: wrapProp,
  defaultWrap = false,
  onWrapChange,
  className,
  ...props
}: CodeBlockProps) {
  const [wrapState, setWrapState] = useState(defaultWrap);
  const [overflowing, setOverflowing] = useState(false);
  const wrap = wrapProp ?? wrapState;
  const setWrap = (next: boolean) => {
    setWrapState(next);
    onWrapChange?.(next);
  };

  return (
    <CodeBlockContext.Provider value={{ wrap, setWrap, overflowing, setOverflowing }}>
      <div
        data-slot="code-block"
        data-wrap={wrap || undefined}
        className={cn(
          "group/code-block flex w-full min-w-0 flex-col rounded-hk-xl bg-hk-island text-hk-ink",
          className,
        )}
        {...props}
      />
    </CodeBlockContext.Provider>
  );
}

function CodeBlockHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="code-block-header"
      className={cn(
        "flex h-8 min-w-0 shrink-0 items-center gap-2 ps-3.5 pe-1 font-hk-ui text-hk-label text-hk-muted",
        className,
      )}
      {...props}
    />
  );
}

function CodeBlockTitle({ className, ...props }: ComponentProps<"span">) {
  return (
    <span data-slot="code-block-title" className={cn("min-w-0 truncate", className)} {...props} />
  );
}

function CodeBlockActions({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="code-block-actions"
      className={cn("ms-auto flex shrink-0 items-center gap-1", className)}
      {...props}
    />
  );
}

function CodeBlockCopyButton({
  value,
  timeout = 2000,
  onClick,
  ...props
}: Omit<ComponentProps<typeof Button>, "icon" | "label" | "children"> & {
  value: string;
  timeout?: number;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), timeout);
    return () => clearTimeout(timer);
  }, [copied, timeout]);

  return (
    <>
      <Button
        data-slot="code-block-copy"
        data-copied={copied || undefined}
        size="s"
        icon={copied ? Tick02Icon : Copy01Icon}
        label={copied ? "Copied" : "Copy"}
        className="data-copied:text-hk-success data-copied:hover:text-hk-success"
        onClick={(...args: Parameters<NonNullable<typeof onClick>>) => {
          onClick?.(...args);
          navigator.clipboard
            .writeText(value)
            .then(() => setCopied(true))
            .catch(() => {});
        }}
        {...props}
      />
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied" : ""}
      </span>
    </>
  );
}

// Shown only when it changes something: a line is longer than the block is wide.
function CodeBlockWrapToggle(props: Omit<ComponentProps<typeof Button>, "icon" | "label">) {
  const { wrap, setWrap, overflowing } = useCodeBlock();
  if (!overflowing) return null;
  return (
    <Button
      data-slot="code-block-wrap"
      variant="toggle"
      size="s"
      icon={TextWrapIcon}
      label={wrap ? "Don't wrap lines" : "Wrap lines"}
      aria-pressed={wrap}
      onClick={() => setWrap(!wrap)}
      {...props}
    />
  );
}

type CodeBlockContentProps = ComponentProps<"pre"> & {
  lineNumbers?: boolean;
  startLine?: number;
};

function CodeBlockContent({
  lineNumbers = false,
  startLine = 1,
  className,
  style,
  children,
  ...props
}: CodeBlockContentProps) {
  const { wrap, overflowing, setOverflowing } = useCodeBlock();
  const ref = useRef<HTMLPreElement>(null);

  useLayoutEffect(() => {
    const pre = ref.current;
    if (!pre) return;
    // Wrapped, a line is too long when it takes more than one line's height.
    const measure = () => {
      if (!wrap) return setOverflowing(pre.scrollWidth > pre.clientWidth + 1);
      const lineHeight = Number.parseFloat(getComputedStyle(pre).lineHeight);
      const lines = pre.querySelectorAll<HTMLElement>("[data-slot=code-block-line]");
      setOverflowing(Array.from(lines).some((line) => line.offsetHeight > lineHeight * 1.5));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(pre);
    if (pre.firstElementChild) observer.observe(pre.firstElementChild);
    return () => observer.disconnect();
  }, [wrap, setOverflowing]);

  return (
    <pre
      ref={ref}
      data-slot="code-block-content"
      data-numbered={lineNumbers || undefined}
      dir="ltr"
      // A region that scrolls sideways must be reachable by keyboard.
      tabIndex={overflowing && !wrap ? 0 : undefined}
      style={{ counterReset: `line ${startLine - 1}`, ...style }}
      className={cn(
        "m-0 min-w-0 overflow-x-auto rounded-b-hk-xl px-3.5 pt-0.5 pb-3 text-start font-hk-mono text-hk-code text-(color:--hk-code-text) [tab-size:4]",
        "outline-0 -outline-offset-2 outline-hk-ring focus-visible:outline-2",
        "group-data-wrap/code-block:break-words group-data-wrap/code-block:whitespace-pre-wrap",
        className,
      )}
      {...props}
    >
      <code
        data-slot="code-block-code"
        className="grid min-w-max font-[inherit] group-data-wrap/code-block:min-w-0 in-data-numbered:grid-cols-[auto_1fr]"
      >
        {children}
      </code>
    </pre>
  );
}

type CodeBlockLineVariant = "default" | "added" | "removed";

function CodeBlockLine({
  variant = "default",
  className,
  children,
  ...props
}: ComponentProps<"span"> & { variant?: CodeBlockLineVariant }) {
  // An empty line holds a newline, so copying a selection keeps blank lines.
  const empty =
    children === undefined ||
    children === null ||
    children === "" ||
    (Array.isArray(children) && children.length === 0);

  return (
    <span
      data-slot="code-block-line"
      data-variant={variant}
      className={cn(
        "-mx-3.5 block min-h-lh px-3.5",
        "data-[variant=added]:bg-hk-code-added data-[variant=removed]:bg-hk-code-removed",
        "in-data-numbered:col-span-2 in-data-numbered:grid in-data-numbered:grid-cols-subgrid in-data-numbered:gap-x-4 in-data-numbered:[counter-increment:line]",
        "in-data-numbered:before:min-w-[2ch] in-data-numbered:before:text-end in-data-numbered:before:text-hk-muted in-data-numbered:before:tabular-nums in-data-numbered:before:select-none in-data-numbered:before:content-[counter(line)]",
        className,
      )}
      {...props}
    >
      <span data-slot="code-block-line-content" className="min-w-0">
        {empty ? "\n" : children}
      </span>
    </span>
  );
}

function InlineCode({ className, ...props }: ComponentProps<"code">) {
  return (
    <code
      data-slot="inline-code"
      className={cn(
        "rounded-[5px] bg-hk-field px-[0.3em] py-[0.1em] font-hk-mono text-[0.87em] text-hk-ink [overflow-wrap:anywhere]",
        className,
      )}
      {...props}
    />
  );
}

export {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
  CodeBlockWrapToggle,
  InlineCode,
};
export type { CodeBlockLineVariant, CodeBlockProps };
