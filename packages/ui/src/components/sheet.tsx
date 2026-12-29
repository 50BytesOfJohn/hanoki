// Sheet: the composer's block (DECISIONS.md, Composer): one block of glass over the page, a writing
// area above its own bar. Waiting messages sit inside it, at the top.
// <Sheet>
//   <SheetQueue status="Paused because you stopped the reply" action={<Button>Resume</Button>}>
//     <SheetQueueItem label="Next" actions={…}>Make her walk.</SheetQueueItem>
//   </SheetQueue>
//   <Attachments>…</Attachments>
//   <Editor />
//   <SheetBar><SheetControls>…</SheetControls><Spacer />…</SheetBar>
// </Sheet>
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn";
import { Icon, type IconSvgElement } from "./icon";

function Sheet({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet"
      className={cn(
        "flex flex-col gap-1.5 rounded-hk-sheet bg-hk-composer py-2 shadow-hk-composer backdrop-blur-[18px] backdrop-saturate-120 transition-shadow duration-(--hk-motion-fast) ease-hk has-[[contenteditable]:focus]:shadow-hk-composer-focus forced-colors:border",
        className,
      )}
      {...props}
    />
  );
}

function SheetBar({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-bar"
      className={cn("flex min-w-0 items-center gap-1.5 px-2", className)}
      {...props}
    />
  );
}

// The bar's quiet controls, side by side: their grounds sit 2 px apart and never overlap.
function SheetControls({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-controls"
      className={cn("flex min-w-0 items-center gap-0.5", className)}
      {...props}
    />
  );
}

function SheetQueue({
  status,
  action,
  className,
  children,
  ...props
}: ComponentProps<"section"> & { status?: ReactNode; action?: ReactNode }) {
  return (
    <section data-slot="sheet-queue" className={cn("flex flex-col px-1.5", className)} {...props}>
      {status ? (
        <div className="flex h-7 items-center gap-2 ps-2.5 text-hk-label text-hk-muted">
          <span className="min-w-0 flex-1 truncate">{status}</span>
          {action}
        </div>
      ) : null}
      <ol className="flex max-h-36 flex-col overflow-y-auto">{children}</ol>
    </section>
  );
}

// One waiting message: its place (“Next”, “Then”), one line of it, actions on hover or focus.
// `icon` marks what the line can't say, such as files; `iconLabel` names it.
function SheetQueueItem({
  label,
  icon,
  iconLabel,
  actions,
  current,
  children,
}: {
  label: string;
  icon?: IconSvgElement;
  iconLabel?: string;
  actions?: ReactNode;
  // Open in the box for editing.
  current?: boolean;
  children: ReactNode;
}) {
  return (
    <li
      data-current={current || undefined}
      className="group/queued flex h-7 shrink-0 items-center gap-3 rounded-hk-md ps-2.5 pe-0.5 text-hk-ui text-hk-soft hover:bg-hk-hover focus-within:bg-hk-hover data-current:bg-hk-active data-current:text-hk-ink"
    >
      <span className="w-8 shrink-0 text-hk-label text-hk-muted">{label}</span>
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        {icon ? <Icon icon={icon} size={12} label={iconLabel} className="text-hk-muted" /> : null}
        <span className="min-w-0 truncate">{children}</span>
      </span>
      {actions ? (
        <span className="flex shrink-0 items-center opacity-0 group-hover/queued:opacity-100 group-focus-within/queued:opacity-100 group-data-current/queued:opacity-100">
          {actions}
        </span>
      ) : null}
    </li>
  );
}

export { Sheet, SheetBar, SheetControls, SheetQueue, SheetQueueItem };
