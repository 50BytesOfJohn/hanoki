// Textarea: the Soft field, growing with its text between three and eight lines.
import { Textarea as TextareaRoot } from "@ui-sdk/react/textarea";
import type { ComponentProps } from "react";

import { withClassName } from "../lib/class-name";
import { fieldClassName } from "../lib/field";

function Textarea({ className, ...props }: ComponentProps<typeof TextareaRoot>) {
  return (
    <TextareaRoot
      className={withClassName(
        `${fieldClassName} h-auto min-h-[calc(18px*3+14px)] max-h-[calc(18px*8+14px)] resize-none py-1.5 text-hk-list leading-4.5 [field-sizing:content] placeholder:text-hk-muted focus-visible:outline-2`,
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
