// AlertDialog: a question that needs an answer before anything else (delete, discard).
// Pop surface over a scrim, 360 px, the answers at the end, the agreeing one last.
// <AlertDialog open={open} onOpenChange={setOpen}>
//   <AlertDialogContent>
//     <AlertDialogTitle>Delete “Draft”?</AlertDialogTitle>
//     <AlertDialogDescription>It goes for good.</AlertDialogDescription>
//     <AlertDialogActions>
//       <AlertDialogClose>Cancel</AlertDialogClose>
//       <AlertDialogClose variant="confirm" action={remove}>Delete</AlertDialogClose>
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
} from "@ui-sdk/react/alert-dialog";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn";
import { withClassName } from "../lib/class-name";
import { ButtonContent, buttonClassName, buttonLook, type ButtonVariant } from "./button";

function AlertDialogContent({
  className,
  children,
  ...props
}: ComponentProps<typeof AlertDialogContentRoot>) {
  return (
    <>
      <AlertDialogBackdrop className="fixed inset-0 bg-hk-scrim transition-opacity duration-(--hk-motion-base) data-ending-style:opacity-0 data-starting-style:opacity-0" />
      <AlertDialogContentRoot
        className={withClassName(
          cn(
            "fixed top-1/2 left-1/2 flex w-90 max-w-[calc(100vw-32px)] -translate-1/2 flex-col gap-1.5 rounded-hk-sheet bg-hk-pop p-5 text-hk-ui text-hk-ink shadow-hk-pop outline-none",
            "transition-[opacity,scale] duration-(--hk-motion-menu-in) ease-hk data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-(--hk-motion-menu-out)",
          ),
          className,
        )}
        {...props}
      >
        {children as ReactNode}
      </AlertDialogContentRoot>
    </>
  );
}

function AlertDialogTitle({ className, ...props }: ComponentProps<typeof AlertDialogTitleRoot>) {
  return (
    <AlertDialogTitleRoot
      className={withClassName("text-[14px] font-semibold", className)}
      {...props}
    />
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
};
