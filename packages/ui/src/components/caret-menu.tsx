// CaretMenu: choices at the text cursor while someone keeps typing, as after “/” or “[[” in a note.
// The text keeps the focus, so its owner filters the items and passes keys on to `useCaretMenu`.
// const menu = useCaretMenu({ values, onChoose });      menu.onKeyDown(event) → true when used
// <CaretMenu aria-label="Blocks" {...menu.props} empty="No blocks match">
//   <CaretMenuGroup label="Basic">
//     <CaretMenuItem value="h1" icon={Heading01Icon} hint="#">Heading 1</CaretMenuItem>
//   </CaretMenuGroup>
// </CaretMenu>
import {
  Command,
  CommandGroup,
  CommandGroupLabel,
  CommandItem,
  CommandList,
} from "@ui-sdk/react/command";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";

import { withClassName } from "../lib/class-name";
import { cn } from "../lib/cn";
import { popupClassName, popupItemClassName, popupLabelClassName } from "../lib/popup";
import { Icon, type IconSvgElement } from "./icon";

function useCaretMenu({
  values,
  onChoose,
}: {
  values: readonly string[];
  onChoose: (value: string) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  // What was picked may be filtered away by the next letter; then the best match is.
  const value = picked !== null && values.includes(picked) ? picked : (values[0] ?? null);
  const key = values.join("\n");
  useEffect(() => setPicked(null), [key]);

  const onKeyDown = (event: KeyboardEvent): boolean => {
    if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return false;
    const index = value === null ? -1 : values.indexOf(value);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (values.length === 0) return false;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setPicked(values[(index + step + values.length) % values.length]!);
      return true;
    }
    if ((event.key === "Enter" || event.key === "Tab") && !event.shiftKey && value !== null) {
      onChoose(value);
      return true;
    }
    return false;
  };

  return { onKeyDown, props: { value, onValueChange: setPicked, onChoose } };
}

type CaretMenuProps = {
  "aria-label": string;
  value: string | null;
  onValueChange: (value: string | null) => void;
  onChoose: (value: string) => void;
  /** Said instead of the list when nothing matches. */
  empty?: ReactNode;
  className?: string;
  children: ReactNode;
};

function CaretMenu({
  "aria-label": label,
  value,
  onValueChange,
  onChoose,
  empty,
  className,
  children,
}: CaretMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [announced, setAnnounced] = useState("");
  // Focus never enters the list, so what is highlighted is said, and scrolled to, from here.
  useEffect(() => {
    const item = ref.current?.querySelector<HTMLElement>("[data-highlighted]");
    item?.scrollIntoView({ block: "nearest" });
    setAnnounced(item?.dataset["name"] ?? "");
  }, [value]);

  return (
    <div
      ref={ref}
      data-slot="caret-menu"
      data-hk-canvas="solid"
      className={cn(popupClassName, "w-64", className)}
      onMouseDown={(event) => event.preventDefault()}
    >
      <Command
        filter={false}
        value={value}
        onValueChange={(next) => next !== null && onValueChange(next)}
        onAction={(next) => onChoose(next)}
      >
        <CommandList
          aria-label={label}
          tabIndex={-1}
          className="max-h-72 scroll-py-1 overflow-y-auto outline-none"
        >
          {children}
        </CommandList>
      </Command>
      {empty ? <p className="px-2 py-1.5 text-hk-muted">{empty}</p> : null}
      <span aria-live="polite" className="sr-only">
        {announced}
      </span>
    </div>
  );
}

function CaretMenuGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <CommandGroup>
      <CommandGroupLabel className={popupLabelClassName}>{label}</CommandGroupLabel>
      {children}
    </CommandGroup>
  );
}

function CaretMenuItem({
  icon,
  hint,
  name,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof CommandItem>, "children"> & {
  icon?: IconSvgElement;
  /** Muted at the row's end: what to type for the same thing, or where it is. */
  hint?: ReactNode;
  /** What is read out when the row is highlighted, when it isn't its text. */
  name?: string;
  children: ReactNode;
}) {
  return (
    <CommandItem
      data-has-icon=""
      data-name={name ?? (typeof children === "string" ? children : undefined)}
      className={withClassName(cn(popupItemClassName, "h-7 [--hk-item-start:8px]"), className)}
      {...props}
    >
      {icon ? <Icon icon={icon} className="text-hk-muted in-data-highlighted:text-hk-ink" /> : null}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {hint ? (
        <span className="max-w-28 shrink-0 truncate ps-3 text-hk-label text-hk-muted">{hint}</span>
      ) : null}
    </CommandItem>
  );
}

export { CaretMenu, CaretMenuGroup, CaretMenuItem, useCaretMenu };
