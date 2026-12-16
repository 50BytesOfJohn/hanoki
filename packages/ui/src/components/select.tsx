// Select: the Soft field with up-and-down chevrons; its list opens under it, at least as wide,
// and the seal marks the choice in use.
// <Select value={level} onValueChange={setLevel}>
//   <SelectTrigger aria-label="Thinking" />
//   <SelectContent>{levels.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
// </Select>
import { UnfoldMoreIcon } from "@hugeicons/core-free-icons";
import {
  Select,
  SelectContent as SelectContentRoot,
  SelectGroup,
  SelectGroupLabel as SelectGroupLabelRoot,
  SelectItem as SelectItemRoot,
  SelectItemIndicator,
  SelectItemText,
  SelectSeparator as SelectSeparatorRoot,
  SelectTrigger as SelectTriggerRoot,
  SelectValue,
} from "@ui-sdk/react/select";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn";
import { withClassName } from "../lib/class-name";
import { fieldClassName } from "../lib/field";
import {
  popupClassName,
  popupItemClassName,
  popupLabelClassName,
  popupSeparatorClassName,
} from "../lib/popup";
import { Icon } from "./icon";
import { Seal } from "./seal";

type SelectTriggerProps = ComponentProps<typeof SelectTriggerRoot> & {
  size?: "s" | "m" | "l";
  placeholder?: string;
};

function SelectTrigger({
  size = "m",
  placeholder,
  className,
  children,
  ...props
}: SelectTriggerProps) {
  return (
    <SelectTriggerRoot
      data-size={size}
      className={withClassName(
        cn(fieldClassName, "cursor-default select-none pe-2 text-start"),
        className,
      )}
      {...props}
    >
      <span className="min-w-0 flex-1 truncate data-placeholder:text-hk-muted">
        {(children as ReactNode) ?? <SelectValue placeholder={placeholder} />}
      </span>
      <Icon icon={UnfoldMoreIcon} size={12} className="text-hk-muted" />
    </SelectTriggerRoot>
  );
}

// A field that looks like a select but opens something larger, such as the model picker.
function SelectButton({
  size = "m",
  className,
  children,
  ...props
}: ComponentProps<"button"> & { size?: "s" | "m" | "l" }) {
  return (
    <button
      type="button"
      data-size={size}
      className={cn(fieldClassName, "cursor-default select-none pe-2 text-start", className)}
      {...props}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <Icon icon={UnfoldMoreIcon} size={12} className="text-hk-muted" />
    </button>
  );
}

function SelectContent({
  className,
  sideOffset = 4,
  ...props
}: ComponentProps<typeof SelectContentRoot>) {
  return (
    <SelectContentRoot
      sideOffset={sideOffset}
      className={withClassName(
        cn(popupClassName, "max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto"),
        className,
      )}
      {...props}
    />
  );
}

function SelectItem({ className, children, ...props }: ComponentProps<typeof SelectItemRoot>) {
  return (
    <SelectItemRoot className={withClassName(popupItemClassName, className)} {...props}>
      <SelectItemIndicator className="absolute start-1.5 flex">
        <Seal />
      </SelectItemIndicator>
      <SelectItemText className="min-w-0 flex-1 truncate">{children as ReactNode}</SelectItemText>
    </SelectItemRoot>
  );
}

function SelectGroupLabel({ className, ...props }: ComponentProps<typeof SelectGroupLabelRoot>) {
  return (
    <SelectGroupLabelRoot className={withClassName(popupLabelClassName, className)} {...props} />
  );
}

function SelectSeparator({ className, ...props }: ComponentProps<typeof SelectSeparatorRoot>) {
  return (
    <SelectSeparatorRoot className={withClassName(popupSeparatorClassName, className)} {...props} />
  );
}

export {
  Select,
  SelectButton,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
