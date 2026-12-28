// Attachments: files on a message (DECISIONS.md, Composer and Chat). No chips and no boxes.
// In the composer, inside the Sheet: photos as small pictures, everything else as a name.
// <Attachments
//   photos={<AttachmentPhoto name="river.png" src={url} onRemove={remove} />}
//   note="This model can't see pictures"
// >
//   <AttachmentFile name="Chapter 2.docx" icon={FileEmpty02Icon} onRemove={remove} />
//   <AttachmentFile name="Plan.pdf" pending />
// </Attachments>
// Above a sent message, one line: <AttachmentLine>With <AttachmentLink>Plan.pdf</AttachmentLink></AttachmentLine>
// While files are dragged over a page: <DropOverlay icon title detail /> in a `relative` parent.
import { Attachment01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn";
import { Icon, type IconSvgElement } from "./icon";
import { Spinner } from "./spinner";

function Attachments({
  photos,
  note,
  className,
  children,
  ...props
}: Omit<ComponentProps<"section">, "children"> & {
  photos?: ReactNode;
  // What the reader should know before sending, such as a file the model can't open.
  note?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section
      data-slot="attachments"
      className={cn("flex flex-col gap-2 px-3 pt-1.5", className)}
      {...props}
    >
      {photos ? <ul className="flex flex-wrap gap-1.5">{photos}</ul> : null}
      {children ? <ul className="flex flex-wrap gap-x-3.5 gap-y-0.5">{children}</ul> : null}
      <p role="status" className="text-hk-label text-hk-muted empty:hidden">
        {note}
      </p>
    </section>
  );
}

// The whole picture is its remove button, with the × over it on hover or focus.
function AttachmentPhoto({
  name,
  src,
  onRemove,
}: {
  name: string;
  src: string;
  onRemove: () => void;
}) {
  return (
    <li className="size-12">
      <button
        type="button"
        title={name}
        aria-label={`Remove ${name}`}
        onClick={onRemove}
        className="group/photo relative block size-full overflow-clip rounded-hk-md bg-hk-hover outline-0 outline-offset-2 outline-hk-ring focus-visible:outline-2"
      >
        <img src={src} alt="" draggable={false} className="size-full object-cover" />
        <span className="absolute inset-0 grid place-items-center bg-(--hk-photo-scrim) text-(--hk-on-photo) opacity-0 transition-opacity duration-(--hk-motion-fast) ease-hk group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100 motion-reduce:transition-none">
          <Icon icon={Cancel01Icon} size={14} />
        </span>
      </button>
    </li>
  );
}

function AttachmentFile({
  name,
  icon,
  pending,
  onRemove,
}: {
  name: string;
  icon?: IconSvgElement;
  // Still being read.
  pending?: boolean;
  onRemove?: () => void;
}) {
  return (
    <li
      aria-busy={pending || undefined}
      className="group/file flex h-5 max-w-full min-w-0 items-center gap-1.5 text-hk-label text-hk-soft"
    >
      <span className="grid size-3 shrink-0 place-items-center text-hk-muted">
        {pending ? (
          <Spinner className="size-2.5" />
        ) : (
          <Icon icon={icon ?? Attachment01Icon} size={12} />
        )}
      </span>
      <span title={name} className={cn("min-w-0 truncate", pending && "text-hk-muted")}>
        {name}
      </span>
      {onRemove ? (
        <button
          type="button"
          aria-label={`Remove ${name}`}
          onClick={onRemove}
          className="-ms-0.5 grid size-4 shrink-0 place-items-center rounded-hk-sm text-hk-muted opacity-0 outline-0 outline-hk-ring group-hover/file:opacity-100 hover:bg-hk-field hover:text-hk-ink focus-visible:opacity-100 focus-visible:outline-2"
        >
          <Icon icon={Cancel01Icon} size={12} />
        </button>
      ) : null}
    </li>
  );
}

function AttachmentLine({ className, children, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="attachment-line"
      className={cn(
        "flex max-w-full min-w-0 items-start gap-1.5 text-hk-label text-hk-muted",
        className,
      )}
      {...props}
    >
      <Icon icon={Attachment01Icon} size={12} className="mt-[0.2em]" />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </p>
  );
}

function AttachmentLink({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "rounded-hk-sm text-start underline decoration-from-font underline-offset-2 outline-0 outline-hk-ring hover:text-hk-ink focus-visible:outline-2",
        className,
      )}
      {...props}
    />
  );
}

// Covers the page a file would be added to. Pointer events pass through, so the page itself keeps
// getting the drag.
function DropOverlay({
  icon = Attachment01Icon,
  title,
  detail,
  className,
}: {
  icon?: IconSvgElement;
  title: ReactNode;
  detail?: ReactNode;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      data-slot="drop-overlay"
      className={cn(
        "pointer-events-none absolute inset-0 z-20 grid place-items-center bg-[color-mix(in_oklab,var(--hk-surface)_88%,transparent)] text-center backdrop-blur-md",
        className,
      )}
    >
      <div className="flex flex-col items-center">
        <Icon icon={icon} className="size-5.5 text-hk-muted" />
        <p className="mt-2.5 mb-0.5 text-sm font-medium text-hk-ink">{title}</p>
        {detail ? <p className="text-hk-label text-hk-muted">{detail}</p> : null}
      </div>
    </div>
  );
}

export {
  AttachmentFile,
  AttachmentLine,
  AttachmentLink,
  AttachmentPhoto,
  Attachments,
  DropOverlay,
};
