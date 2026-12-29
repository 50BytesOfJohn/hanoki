// Panel: a sidebar's parts on the frame's one grid (SYSTEM.md, Spacing and alignment).
// Text on the 20 px edge, grounds 6 px in, labels 12 px muted with 6 px to their control.
// <Panel>
//   <PanelHeader title="This chat">{actions}</PanelHeader>
//   <PanelScroll>
//     <PanelLabel>System prompt</PanelLabel>
//     <PanelSection>{fields}</PanelSection>
//   </PanelScroll>
// </Panel>
import { Alert02Icon } from "@hugeicons/core-free-icons";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn";
import { Icon } from "./icon";

function Panel({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      data-slot="panel"
      className={cn("flex h-full min-h-0 min-w-0 flex-col", className)}
      {...props}
    />
  );
}

// Its buttons are `size="s"` (24 px), as in the page's head.
function PanelHeader({
  title,
  className,
  children,
  ...props
}: ComponentProps<"header"> & { title: ReactNode }) {
  return (
    <header
      data-slot="panel-header"
      className={cn("flex h-(--hk-head-h) shrink-0 items-center gap-0.5 ps-5 pe-1.5", className)}
      {...props}
    >
      <h2 className="min-w-0 flex-1 truncate text-hk-ui font-semibold">{title}</h2>
      {children}
    </header>
  );
}

// Fields, rows and blocks sit 6 px in from the panel's edge.
function PanelSection({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="panel-section" className={cn("shrink-0 px-1.5", className)} {...props} />;
}

function PanelLabel({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="panel-label"
      className={cn(
        "flex h-6 shrink-0 items-end gap-2 ps-5 pe-3.5 pb-1.5 text-hk-label leading-none text-hk-muted select-none",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

// A setting that is on or off: its name on the text edge, the control (a Switch) at the end, 14 px
// in like a field's end. The label is the name and a target: give `htmlFor` the control's id.
// <PanelRow label="Run through a workflow" htmlFor={id}><Switch id={id} /></PanelRow>
function PanelRow({
  label,
  htmlFor,
  className,
  children,
  ...props
}: ComponentProps<"div"> & { label: ReactNode; htmlFor: string }) {
  return (
    <div
      data-slot="panel-row"
      className={cn("flex min-h-7 shrink-0 items-center gap-3 ps-5 pe-3.5", className)}
      {...props}
    >
      <label
        htmlFor={htmlFor}
        className="min-w-0 flex-1 truncate text-hk-ui text-hk-ink select-none"
      >
        {label}
      </label>
      {children}
    </div>
  );
}

function PanelScroll({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="panel-scroll"
      className={cn(
        "hk-scroll-quiet min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3.5",
        className,
      )}
      {...props}
    />
  );
}

// Quiet words for an empty list or a note, on the text edge. `tone="warn"`: something that stops
// it working (a step's model gone), in the warning colour with an icon, so colour isn't alone.
function PanelNote({
  tone = "note",
  className,
  children,
  ...props
}: ComponentProps<"p"> & { tone?: "note" | "warn" }) {
  return (
    <p
      data-slot="panel-note"
      data-tone={tone}
      className={cn(
        "px-5 py-1 text-hk-list text-hk-muted",
        "data-[tone=warn]:flex data-[tone=warn]:gap-2 data-[tone=warn]:text-hk-warn",
        className,
      )}
      {...props}
    >
      {tone === "warn" ? <Icon icon={Alert02Icon} size={14} className="mt-0.5 shrink-0" /> : null}
      {tone === "warn" ? <span className="min-w-0 flex-1">{children}</span> : children}
    </p>
  );
}

// Page: the surface card in the middle of the window (12 px radius), with its head: what is
// open on the left, its own views and close on the right.
function Page({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      data-slot="page"
      data-hk-canvas="solid"
      className={cn(
        "relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-hk-page [background:var(--hk-page-ground)] forced-colors:[background:Canvas]",
        className,
      )}
      {...props}
    />
  );
}

// overlay: the head floats over a page that scrolls beneath it, fading from the surface to
// clear. The fade runs past the head and lets pointers through; the content pads its own top
// (`pt-(--hk-head-h)`) and takes `hk-under-head`, which does the fading where the page is see-through.
function PageHeader({
  actions,
  overlay = false,
  className,
  children,
  ...props
}: ComponentProps<"header"> & { actions?: ReactNode; overlay?: boolean }) {
  return (
    <header
      data-slot="page-header"
      data-overlay={overlay || undefined}
      className={cn(
        "flex h-(--hk-head-h) shrink-0 items-center gap-0.5 px-1.5",
        "data-overlay:absolute data-overlay:inset-x-0 data-overlay:top-0 data-overlay:z-10",
        "data-overlay:before:pointer-events-none data-overlay:before:absolute data-overlay:before:inset-x-0 data-overlay:before:top-0 data-overlay:before:-z-10 data-overlay:before:h-12 data-overlay:before:[background:var(--hk-page-head)] data-overlay:before:[mask-image:linear-gradient(to_bottom,#000_28px,transparent)] data-overlay:before:content-['']",
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-1 items-center">{children}</div>
      {actions ? <div className="flex shrink-0 items-center gap-0.5">{actions}</div> : null}
    </header>
  );
}

export {
  Page,
  PageHeader,
  Panel,
  PanelHeader,
  PanelLabel,
  PanelNote,
  PanelRow,
  PanelScroll,
  PanelSection,
};
