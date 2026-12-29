// WindowTab: a tab in the top bar (DECISIONS.md, Layout). 26 px, 12.5 px muted text; the open
// tab takes the 10% ground and ink. Tabs shrink from 180 px to 112 px, then the strip scrolls.
// <WindowTab active={isActive} icon={ChatIcon} onClose={close}>Chapter 3</WindowTab>
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn";
import { Button } from "./button";
import { Icon, type IconSvgElement } from "./icon";

type WindowTabProps = ComponentProps<"div"> & {
  active?: boolean;
  // Not kept open yet: the next item opened replaces it. Its title leans.
  preview?: boolean;
  // A tab in the sidebar's list instead of the top bar: full width.
  vertical?: boolean;
  // Being dragged: the slot it leaves in the strip, and the copy under the pointer.
  drag?: "slot" | "lifted";
  icon?: IconSvgElement;
  // Shown before the title instead of the icon, such as a “writing” marker.
  lead?: ReactNode;
  closeLabel?: string;
  onClose?: () => void;
};

function WindowTab({
  active,
  preview,
  vertical,
  drag,
  icon,
  lead,
  closeLabel = "Close tab",
  onClose,
  className,
  children,
  ...props
}: WindowTabProps) {
  return (
    <div
      data-slot="window-tab"
      data-active={active || undefined}
      data-preview={preview || undefined}
      data-vertical={vertical || undefined}
      data-drag={drag}
      className={cn(
        "group/tab relative flex h-6.5 min-w-28 max-w-45 shrink basis-45 items-center gap-1.75 rounded-lg ps-2.25 pe-0.5 text-hk-list whitespace-nowrap text-hk-muted select-none",
        "outline-0 -outline-offset-2 outline-hk-ring focus-visible:outline-2",
        "hover:bg-hk-hover hover:text-hk-soft data-active:bg-hk-active data-active:text-hk-ink",
        // Bracketed: in the app, shadcn's stylesheet turns data-vertical: into an orientation check.
        "data-preview:italic data-[vertical]:max-w-none data-[vertical]:basis-auto",
        "data-[drag=slot]:bg-hk-hover data-[drag=slot]:outline-0 data-[drag=slot]:*:invisible",
        "data-[drag=lifted]:w-full data-[drag=lifted]:min-w-0 data-[drag=lifted]:max-w-none data-[drag=lifted]:cursor-grabbing data-[drag=lifted]:bg-hk-pop data-[drag=lifted]:text-hk-ink data-[drag=lifted]:shadow-hk-pop",
        className,
      )}
      {...props}
    >
      {lead ?? (icon ? <Icon icon={icon} size={12} className="text-hk-muted" /> : null)}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {onClose ? (
        <Button
          icon={Cancel01Icon}
          size="s"
          aria-label={closeLabel}
          className="size-5 min-w-5 opacity-0 [&_[data-slot=icon]]:size-3 group-hover/tab:opacity-100 group-data-active/tab:opacity-60 group-data-active/tab:hover:opacity-100 focus-visible:opacity-100"
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
        />
      ) : null}
    </div>
  );
}

export { WindowTab };
export type { WindowTabProps };
