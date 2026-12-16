// Field: a label above its control (12 px, muted, 6 px to it), a description or an error under it.
// <Field><FieldLabel>Name</FieldLabel><Input /><FieldError /></Field>
// Errors never rely on colour alone: they carry an icon and words.
import { Alert02Icon } from "@hugeicons/core-free-icons";
import {
  Field as FieldRoot,
  FieldDescription as FieldDescriptionRoot,
  FieldError as FieldErrorRoot,
  FieldLabel as FieldLabelRoot,
} from "@ui-sdk/react/field";
import type { ComponentProps, ReactNode } from "react";

import { withClassName } from "../lib/class-name";
import { Icon } from "./icon";

function Field({ className, ...props }: ComponentProps<typeof FieldRoot>) {
  return <FieldRoot className={withClassName("flex flex-col", className)} {...props} />;
}

function FieldLabel({ className, ...props }: ComponentProps<typeof FieldLabelRoot>) {
  return (
    <FieldLabelRoot
      className={withClassName("mb-1.5 text-hk-label text-hk-muted select-none", className)}
      {...props}
    />
  );
}

function FieldDescription({ className, ...props }: ComponentProps<typeof FieldDescriptionRoot>) {
  return (
    <FieldDescriptionRoot
      className={withClassName("mt-1.5 text-hk-label text-hk-muted", className)}
      {...props}
    />
  );
}

function FieldError({ className, children, ...props }: ComponentProps<typeof FieldErrorRoot>) {
  return (
    <FieldErrorRoot
      className={withClassName(
        "mt-1.5 flex items-center gap-1.5 text-hk-label text-hk-danger",
        className,
      )}
      {...props}
    >
      <Icon icon={Alert02Icon} size={14} />
      {children as ReactNode}
    </FieldErrorRoot>
  );
}

export { Field, FieldDescription, FieldError, FieldLabel };
