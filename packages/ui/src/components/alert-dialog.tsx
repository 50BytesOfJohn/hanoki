// AlertDialog: a question that needs an answer before anything else (delete, discard).
// The S dialog (DECISIONS.md, Dialogs): 360 px, the answers at the end, the agreeing one last.
// Inside a Dialog's content it opens above it, and the dialog steps back.
// Deleting: the question closes first, then the thing goes. Its page may hold the question.
// <AlertDialog
//   onOpenChange={(open, { returnValue }) => {
//     if (!open && returnValue === "confirm") remove();
//   }}
// >
//   <AlertDialogTrigger render={<Button variant="danger" />}>Delete…</AlertDialogTrigger>
//   <AlertDialogContent>
//     <AlertDialogTitle>Delete “Draft”?</AlertDialogTitle>
//     <AlertDialogDescription>It goes for good.</AlertDialogDescription>
//     <AlertDialogActions>
//       <AlertDialogClose>Cancel</AlertDialogClose>
//       <AlertDialogClose variant="confirm" value="confirm">Delete</AlertDialogClose>
//     </AlertDialogActions>
//   </AlertDialogContent>
// </AlertDialog>
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose as AlertDialogCloseRoot,
  AlertDialogContent as AlertDialogContentRoot,
  AlertDialogDescription as AlertDialogDescriptionRoot,
  AlertDialogTitle as AlertDialogTitleRoot,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn";
import { withClassName } from "../lib/class-name";
import {
  dialogBackdropClassName,
  dialogContentClassName,
  dialogTitleClassName,
} from "../lib/dialog";
import { ButtonContent, buttonClassName, buttonLook, type ButtonVariant } from "./button";

function AlertDialogContent({
  className,
  children,
  ...props
}: ComponentProps<typeof AlertDialogContentRoot>) {
  return (
    <>
      <AlertDialogBackdrop className={dialogBackdropClassName} />
      <AlertDialogContentRoot
        data-size="s"
        className={withClassName(cn(dialogContentClassName, "gap-1.5 p-5"), className)}
        {...props}
      >
        {children as ReactNode}
      </AlertDialogContentRoot>
    </>
  );
}

function AlertDialogTitle({ className, ...props }: ComponentProps<typeof AlertDialogTitleRoot>) {
  return (
    <AlertDialogTitleRoot className={withClassName(dialogTitleClassName, className)} {...props} />
  );
}

function AlertDialogDescription({
  className,
  ...props
}: ComponentProps<typeof AlertDialogDescriptionRoot>) {
  return (
    <AlertDialogDescriptionRoot className={withClassName("text-hk-soft", className)} {...props} />
  );
}

function AlertDialogActions({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("mt-3.5 flex justify-end gap-1.5", className)} {...props} />;
}

function AlertDialogClose({
  variant = "secondary",
  className,
  children,
  ...props
}: ComponentProps<typeof AlertDialogCloseRoot> & { variant?: ButtonVariant }) {
  return (
    <AlertDialogCloseRoot
      {...buttonLook({ variant, children })}
      className={withClassName(buttonClassName, className)}
      {...props}
    >
      <ButtonContent>{children as ReactNode}</ButtonContent>
    </AlertDialogCloseRoot>
  );
}

export {
  AlertDialog,
  AlertDialogActions,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
};
