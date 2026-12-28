// Dialog (DECISIONS.md, Dialogs): a task over the whole window. M 480 px for a short task or a
// form, L the window less 32 px for a tool (the map). Questions use AlertDialog (S).
// <Dialog>
//   <DialogTrigger render={<Button />}>Details</DialogTrigger>
//   <DialogContent>
//     <DialogHeader>
//       <DialogTitle>Chat details</DialogTitle>
//       <DialogDescription>How this chat is named.</DialogDescription>
//     </DialogHeader>
//     <DialogBody>…fields…</DialogBody>
//     <DialogFooter>
//       <DialogClose>Cancel</DialogClose>
//       <DialogClose variant="primary" action={save}>Save</DialogClose>
//     </DialogFooter>
//     <DialogCloseButton />
//   </DialogContent>
// </Dialog>
// Large: <DialogContent size="l">
//   <DialogBar><DialogTitle>Map</DialogTitle><DialogBarContext>Letter</DialogBarContext></DialogBar>
//   <DialogFill>…the work…</DialogFill>
// </DialogContent>
// A small window (Settings): <DialogContent size="l" ground="frame"> takes the frame's ground, and a
// Page inside it is the lighter card.
// Search: <DialogContent size="command" ground="frame"> holds a Command as its page, 640 px wide with
// the picker's 6 px gutter, and KeyHints under it.
// A Dialog or AlertDialog inside another's content opens above it, and the one below steps back.
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import {
  Dialog,
  DialogBackdrop,
  DialogClose as DialogCloseRoot,
  DialogContent as DialogContentRoot,
  DialogDescription as DialogDescriptionRoot,
  DialogTitle as DialogTitleRoot,
  DialogTrigger,
  createDialogController,
} from "@ui-sdk/react/dialog";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn";
import { withClassName } from "../lib/class-name";
import {
  dialogBackdropClassName,
  dialogContentClassName,
  dialogTitleClassName,
} from "../lib/dialog";
import { ButtonContent, buttonClassName, buttonLook, type ButtonVariant } from "./button";

type DialogSize = "m" | "l" | "command";

function DialogContent({
  size = "m",
  ground = "pop",
  preview = false,
  className,
  children,
  ...props
}: ComponentProps<typeof DialogContentRoot> & {
  size?: DialogSize;
  ground?: "pop" | "frame";
  preview?: boolean;
}) {
  return (
    <>
      <DialogBackdrop className={cn(dialogBackdropClassName, preview && "bg-transparent")} />
      <DialogContentRoot
        data-size={preview ? "m" : size}
        data-hk-canvas="solid"
        data-ground={ground === "frame" ? "frame" : undefined}
        className={withClassName(
          cn(
            dialogContentClassName,
            "data-[ground=frame]:bg-hk-panel",
            preview && "top-auto bottom-10 w-fit p-1 rounded-hk-lg",
          ),
          className,
        )}
        {...props}
      >
        {children as ReactNode}
      </DialogContentRoot>
    </>
  );
}

// Title and description on the 20 px edge, clear of the close button.
function DialogHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1 ps-5 pe-14 pt-4.5", className)}
      {...props}
    />
  );
}

// The large dialog's heading: the title, context and tools in a 44 px bar, then the close button.
function DialogBar({
  closeLabel = "Close",
  tools,
  className,
  children,
  ...props
}: ComponentProps<"div"> & {
  closeLabel?: string;
  // Buttons at the end, before the close button.
  tools?: ReactNode;
}) {
  return (
    <div
      data-slot="dialog-bar"
      className={cn(
        "flex h-11 shrink-0 items-center gap-1 ps-5 pe-2 [--hk-dialog-title:13px]",
        className,
      )}
      {...props}
    >
      {children}
      <span className="flex-1" />
      {tools}
      <DialogCloseButton label={closeLabel} className="static" />
    </div>
  );
}

// Muted context beside the bar's title: the chat or note the tool is looking at.
function DialogBarContext({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="dialog-bar-context"
      className={cn("ms-1.5 min-w-0 truncate text-hk-muted", className)}
      {...props}
    />
  );
}

// The large dialog's work area, under the bar: fills the rest, 6 px in from the edges.
function DialogFill({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-fill"
      className={cn(
        "relative mx-1.5 mb-1.5 min-h-0 flex-1 overflow-hidden rounded-hk-xl",
        className,
      )}
      {...props}
    />
  );
}

function DialogTitle({ className, ...props }: ComponentProps<typeof DialogTitleRoot>) {
  return <DialogTitleRoot className={withClassName(dialogTitleClassName, className)} {...props} />;
}

function DialogDescription({ className, ...props }: ComponentProps<typeof DialogDescriptionRoot>) {
  return <DialogDescriptionRoot className={withClassName("text-hk-soft", className)} {...props} />;
}

// Scrolls when the content is taller than the window; the header and footer stay.
function DialogBody({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      className={cn("flex min-h-0 flex-col gap-4 overflow-auto px-5 pt-4", className)}
      {...props}
    />
  );
}

// Actions at the end, the agreeing one last. A destructive one goes alone at the start, before a Spacer.
function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn("flex shrink-0 items-center justify-end gap-1.5 p-5", className)}
      {...props}
    />
  );
}

function DialogClose({
  variant = "secondary",
  className,
  children,
  ...props
}: ComponentProps<typeof DialogCloseRoot> & { variant?: ButtonVariant }) {
  return (
    <DialogCloseRoot
      {...buttonLook({ variant, children })}
      className={withClassName(buttonClassName, className)}
      {...props}
    >
      <ButtonContent>{children as ReactNode}</ButtonContent>
    </DialogCloseRoot>
  );
}

// The ×, 12 px from the top and end of a dialog. DialogBar draws its own.
function DialogCloseButton({
  label = "Close",
  className,
  ...props
}: Omit<ComponentProps<typeof DialogCloseRoot>, "children"> & { label?: string }) {
  return (
    <DialogCloseRoot
      {...buttonLook({ icon: Cancel01Icon, label })}
      className={withClassName(cn(buttonClassName, "absolute end-3 top-3"), className)}
      {...props}
    >
      <ButtonContent icon={Cancel01Icon} />
    </DialogCloseRoot>
  );
}

export {
  Dialog,
  DialogBar,
  DialogBarContext,
  DialogBody,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogFill,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  createDialogController,
};
export type { DialogSize };
