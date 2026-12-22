import { cn } from "./cn";

// Dialogs (DECISIONS.md, Dialogs): window-wide, Pop to open, Step back when another opens above.
// Shared by Dialog and AlertDialog, so a confirmation over a dialog stacks the same way.
// Centred with inset and auto margins, not a translate, so `translate` stays free for the step.
const dialogContentClassName = cn(
  "fixed inset-0 m-auto flex h-fit max-h-[calc(100dvh-48px)] w-(--hk-dialog-width) max-w-[calc(100vw-32px)] flex-col rounded-hk-sheet bg-hk-pop text-hk-ui text-hk-ink shadow-hk-dialog outline-none",
  "[--hk-dialog-width:480px] [--hk-dialog-title:15px] data-[size=s]:[--hk-dialog-width:360px] data-[size=s]:[--hk-dialog-title:14px]",
  "data-[size=command]:[--hk-dialog-width:640px] data-[size=command]:h-116 data-[size=command]:p-1.5 data-[size=command]:pb-0",
  "data-[size=l]:inset-8 data-[size=l]:my-0 data-[size=l]:h-auto data-[size=l]:max-h-none data-[size=l]:w-auto data-[size=l]:max-w-310",
  // Pop: opacity and scale .96 → 1; a large dialog from .985, so a big surface doesn't zoom.
  "transition-[opacity,scale,translate] duration-(--hk-motion-dialog-in) ease-hk",
  "data-starting-style:scale-96 data-starting-style:opacity-0 data-[size=l]:data-starting-style:scale-[.985]",
  "data-ending-style:scale-98 data-ending-style:opacity-0 data-ending-style:duration-(--hk-motion-dialog-out)",
  // Step back: with a dialog open above it, this one shrinks a step, rises and dims.
  "[--hk-dialog-step:12px] [--hk-dialog-shrink:0.035] data-[size=l]:[--hk-dialog-step:8px] data-[size=l]:[--hk-dialog-shrink:0.02]",
  "data-nested-open:translate-y-[calc(var(--hk-dialog-step)*var(--dialog-stack)*-1)] data-nested-open:scale-[calc(1-var(--hk-dialog-shrink)*var(--dialog-stack))]",
  "motion-reduce:data-nested-open:translate-y-0 motion-reduce:data-nested-open:scale-100",
  "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-hk-dim after:opacity-0 after:transition-opacity after:duration-(--hk-motion-dialog-in) data-nested-open:after:opacity-100",
);

// One scrim for the whole stack: a nested dialog's backdrop is clear, so the window dims once.
const dialogBackdropClassName = cn(
  "fixed inset-0 bg-hk-scrim transition-opacity duration-(--hk-motion-dialog-in) ease-hk data-nested:bg-transparent",
  "data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-(--hk-motion-dialog-out)",
);

const dialogTitleClassName =
  "text-(length:--hk-dialog-title) leading-[22px] font-semibold text-hk-ink";

export { dialogBackdropClassName, dialogContentClassName, dialogTitleClassName };
