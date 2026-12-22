// Command: a search field over a list, as in the model picker (DECISIONS.md, Model picker).
// The field and the list are one page: the field is its first row, the list the rest. The page is
// `pop`; a container on another ground sets `--hk-command-page` (Popover `frame` does).
// Focus stays in the field; arrows move the highlight, Enter runs it.
// <Command filter={false} onAction={use}>
//   <CommandInput aria-label="Search models" placeholder="Search models" end={<Island … />} />
//   <CommandList aria-label="Pinned">
//     <CommandItem value={id} current={id === inUse}>…</CommandItem>
//   </CommandList>
//   <CommandEmpty>No models match “x”</CommandEmpty>
// </Command>
// Items: `size` "m" (32 px), "l" (48 px, a second line), "tile" (a block in a grid).
// `current` puts a tick in the item's gutter; the ground is for the pointer and keyboard.
// `mark="ground"` drops the gutter: a current item takes the sidebar's 4% ground instead, under
// hover and the highlight. A tile always does.
// CommandBar: controls between the field and the list, such as filters, on the same page.
// CommandMatch: an item's name with the letters the search found in full ink and semibold.
import { Search01Icon } from "@hugeicons/core-free-icons";
import {
  Command as CommandRoot,
  CommandEmpty as CommandEmptyRoot,
  CommandInput as CommandInputRoot,
  CommandItem as CommandItemRoot,
  CommandList as CommandListRoot,
} from "@ui-sdk/react/command";
import { Fragment, type ComponentProps, type ReactNode } from "react";

import { cn } from "../lib/cn";
import { withClassName } from "../lib/class-name";
import { Icon, type IconSvgElement } from "./icon";
import { Tick } from "./tick";

function Command({ className, ...props }: ComponentProps<typeof CommandRoot>) {
  return (
    <CommandRoot
      className={withClassName("flex min-h-0 min-w-0 flex-col outline-none", className)}
      {...props}
    />
  );
}

type CommandInputProps = Omit<ComponentProps<typeof CommandInputRoot>, "className"> & {
  className?: string;
  icon?: IconSvgElement;
  // Controls at the row's end, such as a view switch.
  end?: ReactNode;
};

function CommandInput({ icon = Search01Icon, end, className, ...props }: CommandInputProps) {
  return (
    <div
      data-slot="command-field"
      className={cn(
        "flex h-11 shrink-0 items-center gap-2.5 rounded-t-hk-xl bg-[var(--hk-command-page,var(--hk-pop))] ps-3.5 pe-2",
        className,
      )}
    >
      <Icon icon={icon} className="text-hk-muted" />
      <CommandInputRoot
        className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-hk-ink outline-none placeholder:text-hk-muted"
        {...props}
      />
      {end}
    </div>
  );
}

function CommandBar({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="command-bar"
      className={cn(
        "flex shrink-0 items-center bg-[var(--hk-command-page,var(--hk-pop))] px-1.5 pb-1",
        className,
      )}
      {...props}
    />
  );
}

function CommandList({ className, ...props }: ComponentProps<typeof CommandListRoot>) {
  return (
    <CommandListRoot
      className={withClassName(
        "min-h-0 flex-1 scroll-py-1.5 overflow-y-auto [&:has(~[data-empty])]:hidden rounded-b-hk-xl bg-[var(--hk-command-page,var(--hk-pop))] px-1.5 pt-1.25 pb-2 outline-none",
        className,
      )}
      {...props}
    />
  );
}

type CommandItemSize = "m" | "l" | "tile";

type CommandItemProps = Omit<ComponentProps<typeof CommandItemRoot>, "children"> & {
  size?: CommandItemSize;
  current?: boolean;
  mark?: "tick" | "ground";
  children?: ReactNode;
};

function CommandItem({
  size = "m",
  current,
  mark = size === "tile" ? "ground" : "tick",
  className,
  children,
  ...props
}: CommandItemProps) {
  return (
    <CommandItemRoot
      data-current={current || undefined}
      aria-current={current || undefined}
      className={withClassName(
        cn(
          "relative flex min-w-0 cursor-default rounded-hk-lg text-hk-ui whitespace-nowrap text-hk-soft outline-none select-none",
          "hover:bg-hk-hover data-highlighted:bg-hk-active data-highlighted:text-hk-ink data-disabled:opacity-40",
          // Under :where() so hover and the highlight always win over it.
          mark === "ground" && "[&:where([data-current])]:bg-hk-current data-current:text-hk-ink",
          size === "tile"
            ? "h-21 flex-col gap-0.5 rounded-hk-xl px-3 py-2.75"
            : cn(
                "items-center gap-2.5 pe-2",
                mark === "ground" ? "ps-2" : "ps-5.5",
                size === "l" ? "h-12" : "h-8",
              ),
        ),
        className,
      )}
      {...props}
    >
      {current && mark === "tick" ? (
        <Tick className="absolute start-1.5 top-[calc(50%-6px)]" />
      ) : null}
      {children}
    </CommandItemRoot>
  );
}

type MatchRange = readonly [start: number, end: number];

// `ranges`: where the search matched, in order and apart. None leaves the name plain.
function CommandMatch({
  text,
  ranges,
  className,
  ...props
}: Omit<ComponentProps<"span">, "children"> & { text: string; ranges: readonly MatchRange[] }) {
  return (
    <span data-slot="command-match" className={cn("truncate", className)} {...props}>
      {ranges.map(([start, end], index) => (
        <Fragment key={start}>
          {text.slice(ranges[index - 1]?.[1] ?? 0, start)}
          <mark className="bg-transparent font-semibold text-hk-ink">{text.slice(start, end)}</mark>
        </Fragment>
      ))}
      {text.slice(ranges.at(-1)?.[1] ?? 0)}
    </span>
  );
}

function CommandEmpty({ className, ...props }: ComponentProps<typeof CommandEmptyRoot>) {
  return (
    <CommandEmptyRoot
      className={withClassName(
        "flex-1 rounded-b-hk-xl bg-[var(--hk-command-page,var(--hk-pop))] px-4 py-10 text-center text-hk-ui text-hk-muted not-data-empty:hidden",
        className,
      )}
      {...props}
    />
  );
}

// A row of key hints under a list, as plain text: “↑↓ Choose  ⌘E Thinking”.
function KeyHints({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="key-hints"
      className={cn(
        "flex min-w-0 items-center gap-4 overflow-hidden text-[11.5px] whitespace-nowrap text-hk-muted",
        className,
      )}
      {...props}
    />
  );
}

function KeyHint({ keys, children }: { keys: string; children: ReactNode }) {
  return (
    <span data-slot="key-hint" className="last:ms-auto">
      <b className="me-1.25 font-normal text-hk-soft">{keys}</b>
      {children}
    </span>
  );
}

export {
  Command,
  CommandBar,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  CommandMatch,
  KeyHint,
  KeyHints,
};
export type { CommandInputProps, CommandItemProps, CommandItemSize, MatchRange };
