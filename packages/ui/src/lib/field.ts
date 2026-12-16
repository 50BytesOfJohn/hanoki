import { cn } from "./cn";

// The one field (DECISIONS.md, Buttons and fields, and This chat): Soft, 6% ground, 9% on hover,
// 10% while open, the ring while it holds the caret. Value 14 px in. Sizes s 24, m 28, l 36.
const fieldClassName = cn(
  "flex h-(--h) w-full min-w-0 items-center gap-2 rounded-(--r) bg-hk-field px-(--px) text-(length:--fs) text-hk-ink",
  "[--fs:13px] [--h:28px] [--px:14px] [--r:var(--hk-radius-md)]",
  "data-[size=s]:[--fs:12.5px] data-[size=s]:[--h:24px] data-[size=s]:[--px:8px] data-[size=s]:[--r:var(--hk-radius-sm)]",
  "data-[size=l]:[--fs:14px] data-[size=l]:[--h:36px] data-[size=l]:[--px:12px] data-[size=l]:[--r:var(--hk-radius-lg)]",
  "transition-[background-color,box-shadow,outline-color,opacity] duration-(--hk-motion-fast) ease-hk motion-reduce:transition-none",
  "hover:bg-hk-field-hover focus-within:bg-hk-field data-open:bg-hk-active",
  "outline-0 outline-offset-2 outline-hk-ring focus-visible:outline-2 has-[input:focus-visible,textarea:focus-visible]:outline-2",
  "has-[[aria-invalid=true]]:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--hk-danger)_70%,transparent)] aria-invalid:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--hk-danger)_70%,transparent)]",
  "has-[[readonly]]:bg-transparent has-[[readonly]]:shadow-[inset_0_0_0_1px_var(--hk-hair)]",
  "data-disabled:opacity-42 has-disabled:opacity-42",
);

// The bare text control inside a field.
const fieldInputClassName =
  "h-full min-w-0 flex-1 bg-transparent text-ellipsis text-inherit outline-none placeholder:text-hk-muted";

export { fieldClassName, fieldInputClassName };
