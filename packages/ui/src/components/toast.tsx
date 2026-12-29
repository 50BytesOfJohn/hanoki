// Notifications (DECISIONS.md, Notifications): Slip, a small solid sheet; only the icon has colour.
// Raise one from anywhere:
// toast({ title: "Chat moved" })                                     plain, gone in 5 s
// toast({ type: "success" | "warning" | "error" | "loading", title, description })
// toast({ icon: StickyNote03Icon, title: "Note created", action: { label: "Undo", onAction, done: "Note removed" } })
// `done` turns the same notification into its answer. `cancel` adds a second button that only closes.
// Errors, work in progress and questions stay until closed; one with a button, or a warning, 10 s.
// ToastRegion is mounted once, by the app's frame, which sets --hk-toast-top and --hk-toast-end.
import {
  Alert02Icon,
  AlertCircleIcon,
  Cancel01Icon,
  InformationCircleIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import {
  createToaster,
  Toast as ToastRoot,
  ToastAction as ToastActionRoot,
  ToastClose as ToastCloseRoot,
  ToastDescription as ToastDescriptionRoot,
  ToastRegion as ToastRegionRoot,
  ToastTitle as ToastTitleRoot,
} from "@ui-sdk/react/toast";
import type { ComponentProps, ReactNode } from "react";

import { withClassName } from "../lib/class-name";
import { cn } from "../lib/cn";
import { ButtonContent, buttonClassName, buttonLook } from "./button";
import { Icon, type IconSvgElement } from "./icon";
import { Spinner } from "./spinner";

type ToastType = "info" | "success" | "warning" | "error" | "loading";

type ToastOptions = {
  type?: ToastType;
  title: string;
  description?: string;
  // The thing it is about, for a plain one; the other types have their own.
  icon?: IconSvgElement;
  action?: { label: string; onAction: () => unknown; done?: string };
  cancel?: { label: string };
  duration?: number;
  onClose?: () => void;
};

const SHORT_MS = 5000;
const LONG_MS = 10_000;
const DONE_MS = 2500;

const TYPE_ICONS = {
  info: InformationCircleIcon,
  success: Tick02Icon,
  warning: Alert02Icon,
  error: AlertCircleIcon,
};

const toaster = createToaster();

function getDuration({ type, action, cancel }: ToastOptions) {
  if (type === "error" || type === "loading" || cancel) return Infinity;
  return type === "warning" || action ? LONG_MS : SHORT_MS;
}

// Every field is set, so an update never keeps a button or a line from what it replaces.
function toQueued(options: ToastOptions, getId: () => string) {
  const { type = "info", title, description, icon, action, cancel, onClose } = options;
  const showDone = () => {
    if (action?.done) {
      toast.update(getId(), { type: "success", title: action.done, duration: DONE_MS });
    }
  };
  return {
    type,
    title,
    description,
    duration: options.duration ?? getDuration(options),
    data: { icon },
    cancel,
    onDismiss: onClose && (() => onClose()),
    action: action && {
      label: action.label,
      dismiss: !action.done,
      onAction: () => {
        const result = action.onAction();
        if (result instanceof Promise) return result.then(showDone);
        showDone();
      },
    },
  };
}

function toast(options: ToastOptions): string {
  const id: string = toaster(toQueued(options, () => id));
  return id;
}

// False when it was closed in the meantime.
toast.update = (id: string, options: ToastOptions): boolean =>
  toaster.update(
    id,
    toQueued(options, () => id),
  );

toast.dismiss = (id?: string): void => toaster.dismiss(id);

function ToastRegion({
  className,
  ...props
}: Omit<ComponentProps<typeof ToastRegionRoot>, "toaster" | "side" | "align" | "children">) {
  return (
    <ToastRegionRoot
      toaster={toaster}
      side="top"
      align="end"
      className={withClassName(
        "mt-(--hk-toast-top,12px) me-(--hk-toast-end,12px) h-(--toast-front-height) w-85 max-w-[calc(100vw-24px)] outline-none data-expanded:h-[calc(var(--toast-stack-height)+(var(--toast-count)-1)*8px)]",
        className,
      )}
      {...props}
    >
      {({ type, description, action, cancel, data }) => (
        <Toast>
          <ToastIcon type={type as ToastType} icon={(data as { icon?: IconSvgElement })?.icon} />
          <ToastTitle />
          <div className="flex gap-1">
            {action && !cancel ? <ToastAction>{action.label}</ToastAction> : null}
            <ToastClose />
          </div>
          {description ? <ToastDescription /> : null}
          {cancel ? (
            <div className="col-span-2 col-start-2 flex gap-1 pt-1.5 pb-0.5">
              {action ? <ToastAction>{action.label}</ToastAction> : null}
              <ToastCloseRoot
                {...buttonLook({ variant: "ghost", size: "s" })}
                className={buttonClassName}
              >
                {cancel.label}
              </ToastCloseRoot>
            </div>
          ) : null}
        </Toast>
      )}
    </ToastRegionRoot>
  );
}

function Toast({
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof ToastRoot>, "children"> & { children: ReactNode }) {
  return (
    <ToastRoot
      data-hk-canvas="solid"
      className={withClassName(
        cn(
          "absolute inset-x-0 top-0 z-[calc(100-var(--toast-index))] h-(--toast-height) origin-bottom overflow-clip rounded-hk-page bg-hk-pop text-hk-ui text-hk-ink shadow-hk-pop select-none",
          "outline-0 outline-offset-2 outline-hk-ring focus-visible:outline-2",
          // Collapsed, those behind take the front one's height and peek out 8 px below it.
          "[--content:1] [--y:calc(var(--toast-index)*8px)] scale-[calc(1-var(--toast-index)*.05)] translate-x-(--toast-swipe-x,0px) translate-y-[calc(var(--y)+var(--toast-swipe-y,0px))]",
          "not-data-front:not-data-expanded:h-(--toast-front-height) not-data-front:not-data-expanded:[--content:0]",
          "data-expanded:scale-100 data-expanded:[--y:calc(var(--toast-offset)+var(--toast-index)*8px)]",
          "transition-[opacity,scale,translate,height] duration-(--hk-motion-dialog-in) ease-hk motion-reduce:transition-opacity",
          "data-starting-style:opacity-0 data-starting-style:data-front:[--y:-10px]",
          "data-ending-style:scale-98 data-ending-style:opacity-0 data-ending-style:duration-(--hk-motion-dialog-out)",
          "data-swiping:transition-none",
        ),
        className,
      )}
      render={(attributes, state) => (
        <li
          {...attributes}
          inert={state.leaving || (!state.expanded && !state.front) || undefined}
        />
      )}
      {...props}
    >
      {/* The solid field colours are darker than this sheet, so buttons take tints of the ink. */}
      <div className="grid grid-cols-[16px_1fr_auto] items-start gap-x-2 py-2.5 ps-3.5 pe-2 opacity-(--content) transition-opacity duration-(--hk-motion-fast) ease-hk [--hk-field-hover:var(--hk-active)] [--hk-field-pressed:var(--hk-pressed)] [--hk-field:var(--hk-hover)]">
        {children}
      </div>
    </ToastRoot>
  );
}

function ToastIcon({ type, icon }: { type: ToastType; icon?: IconSvgElement }) {
  return (
    <span
      data-slot="toast-icon"
      data-type={type}
      className="grid h-6 place-items-center text-hk-muted data-[type=error]:text-hk-danger data-[type=success]:text-hk-success data-[type=warning]:text-hk-warn"
    >
      {type === "loading" ? <Spinner /> : <Icon icon={icon ?? TYPE_ICONS[type]} />}
    </span>
  );
}

function ToastTitle({ className, ...props }: ComponentProps<typeof ToastTitleRoot>) {
  return (
    <ToastTitleRoot
      className={withClassName(
        "min-w-0 py-0.5 leading-5 font-medium wrap-anywhere text-pretty",
        className,
      )}
      {...props}
    />
  );
}

function ToastDescription({ className, ...props }: ComponentProps<typeof ToastDescriptionRoot>) {
  return (
    <ToastDescriptionRoot
      className={withClassName(
        "col-span-2 col-start-2 -mt-0.5 pe-1.5 pb-0.5 text-hk-list wrap-anywhere text-pretty text-hk-muted",
        className,
      )}
      {...props}
    />
  );
}

function ToastAction({ className, children, ...props }: ComponentProps<typeof ToastActionRoot>) {
  return (
    <ToastActionRoot
      {...buttonLook({ variant: "secondary", size: "s" })}
      className={withClassName(buttonClassName, className)}
      {...props}
    >
      {(state) => (
        <ButtonContent size="s">
          {children instanceof Function ? children(state) : children}
        </ButtonContent>
      )}
    </ToastActionRoot>
  );
}

function ToastClose({ className, ...props }: ComponentProps<typeof ToastCloseRoot>) {
  return (
    <ToastCloseRoot
      {...buttonLook({ size: "s", icon: Cancel01Icon, label: "Close" })}
      className={withClassName(buttonClassName, className)}
      {...props}
    >
      <Icon icon={Cancel01Icon} size={14} />
    </ToastCloseRoot>
  );
}

export { toast, ToastRegion };
export type { ToastOptions, ToastType };
