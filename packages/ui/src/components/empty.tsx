// Empty: a list with nothing in it (DECISIONS.md, Empty states). The title says what is empty, one
// line says what will appear or how to fill it.
// <Empty icons={[UserIcon, LeafIcon]} title="No messages yet">Each message is listed here.</Empty>
// icons: the list's own two, joined by a stem in the column its rows will use. Leave them out when
// a filter finds nothing. action: a Button, only when the next step can be taken right here.
// size: panel (on the panel's text and name edges), page (centred, for dialogs and pages).
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn";
import { Icon, type IconSvgElement } from "./icon";

type EmptyProps = Omit<ComponentProps<"div">, "title"> & {
  title: ReactNode;
  icons?: readonly [IconSvgElement, IconSvgElement];
  action?: ReactNode;
  size?: "panel" | "page";
};

const ENTER = "ease-hk motion-reduce:transition-none starting:opacity-0";
const RISE = `transition-[opacity,translate] duration-400 starting:translate-y-1 ${ENTER}`;

function Empty({
  title,
  icons,
  action,
  size = "panel",
  className,
  children,
  ...props
}: EmptyProps) {
  const page = size === "page";
  return (
    <div
      data-slot="empty"
      data-size={size}
      className={cn(
        page
          ? "m-auto flex w-full max-w-70 flex-col items-center gap-3 text-center"
          : "grid shrink-0 gap-x-2 px-5 py-1",
        !page && icons && "grid-cols-[16px_minmax(0,1fr)]",
        className,
      )}
      {...props}
    >
      {icons ? (
        <div
          aria-hidden
          data-slot="empty-stem"
          className={cn(
            "flex items-center text-hk-muted/70",
            page ? "gap-1.5" : "flex-col gap-1 py-px",
          )}
        >
          <Icon icon={icons[0]} className={cn("transition-opacity duration-300", ENTER)} />
          <span
            className={cn(
              "bg-hk-twig transition-[scale] delay-100 duration-500 ease-hk motion-reduce:transition-none",
              page
                ? "h-px w-7 origin-left starting:scale-x-0"
                : "min-h-2.5 w-px flex-1 origin-top starting:scale-y-0",
            )}
          />
          <Icon
            icon={icons[1]}
            className={cn("transition-opacity delay-400 duration-300", ENTER)}
          />
        </div>
      ) : null}
      <div className="min-w-0">
        <p className={cn("text-hk-ui wrap-anywhere text-hk-ink", RISE)}>{title}</p>
        {children ? (
          <p className={cn("mt-0.5 text-hk-list text-pretty text-hk-muted delay-50", RISE)}>
            {children}
          </p>
        ) : null}
      </div>
      {action ? (
        <div className={cn("delay-100", !page && "mt-2.5", !page && icons && "col-start-2", RISE)}>
          {action}
        </div>
      ) : null}
    </div>
  );
}

export { Empty };
export type { EmptyProps };
