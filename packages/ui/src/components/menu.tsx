// Menu (DECISIONS.md, Context menus): actions get icons, choices get a tick.
// <Menu onAction={run}>
//   <MenuTrigger render={<Button icon={MoreHorizontalIcon} label="More" />} />
//   <MenuContent>
//     <MenuItem value="copy" icon={Copy01Icon} shortcut="mod+c">Copy</MenuItem>
//     <MenuSeparator />
//     <MenuItem value="trash" icon={Delete02Icon} destructive>Move to trash</MenuItem>
//   </MenuContent>
// </Menu>
// Right-click: wrap the area in <MenuContextTrigger>. One level of submenu: MenuSub.
// A pin that is set: <MenuItem icon={PinIcon} accent>Unpin</MenuItem>. A disabled item can say
// why under its label: <MenuItem disabled description="Add a model first">Write again</MenuItem>.
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import {
  Menu as MenuRoot,
  MenuContent as MenuContentRoot,
  MenuCheckboxItem as MenuCheckboxItemRoot,
  MenuContextTrigger,
  MenuGroup,
  MenuGroupLabel as MenuGroupLabelRoot,
  MenuItem as MenuItemRoot,
  MenuItemIcon,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem as MenuRadioItemRoot,
  MenuSeparator as MenuSeparatorRoot,
  MenuShortcut,
  MenuSub as MenuSubRoot,
  MenuSubContent as MenuSubContentRoot,
  MenuSubTrigger as MenuSubTriggerRoot,
  MenuTrigger,
  createMenuController,
} from "@ui-sdk/react/menu";
import { createContext, useContext, useState, type ComponentProps, type ReactNode } from "react";

import { withClassName } from "../lib/class-name";
import { cn } from "../lib/cn";
import {
  popupClassName,
  popupItemClassName,
  popupLabelClassName,
  popupSeparatorClassName,
} from "../lib/popup";
import { Icon, type IconSvgElement } from "./icon";
import { Tick } from "./tick";

// Fast paths (DECISIONS.md, Context menus): no animation when the keyboard opens a menu or
// submenu, or when a menu opens within 300 ms of one closing, so repeated use stays quick.
const InstantContext = createContext(false);
const REOPEN_WINDOW_MS = 300;
let lastMenuClose = Number.NEGATIVE_INFINITY;

type OpenChange = NonNullable<ComponentProps<typeof MenuRoot>["onOpenChange"]>;

function useInstantOpen(onOpenChange: OpenChange | undefined, root: boolean) {
  const [instant, setInstant] = useState(false);
  const handleOpenChange: OpenChange = (open, details) => {
    onOpenChange?.(open, details);
    if (details.canceled) return;
    if (open) {
      const reopened = root && performance.now() - lastMenuClose < REOPEN_WINDOW_MS;
      setInstant(details.source === "keyboard" || reopened);
    } else if (root) {
      lastMenuClose = performance.now();
    }
  };
  return [instant, handleOpenChange] as const;
}

function Menu({ delay = 100, onOpenChange, ...props }: ComponentProps<typeof MenuRoot>) {
  const [instant, handleOpenChange] = useInstantOpen(onOpenChange, true);
  return (
    <InstantContext.Provider value={instant}>
      <MenuRoot delay={delay} onOpenChange={handleOpenChange} {...props} />
    </InstantContext.Provider>
  );
}

function MenuSub({ onOpenChange, ...props }: ComponentProps<typeof MenuSubRoot>) {
  const [instant, handleOpenChange] = useInstantOpen(onOpenChange, false);
  return (
    <InstantContext.Provider value={instant}>
      <MenuSubRoot onOpenChange={handleOpenChange} {...props} />
    </InstantContext.Provider>
  );
}

function MenuContent({
  className,
  sideOffset = 4,
  ...props
}: ComponentProps<typeof MenuContentRoot>) {
  const instant = useContext(InstantContext);
  return (
    <MenuContentRoot
      sideOffset={sideOffset}
      data-instant={instant ? "" : undefined}
      className={withClassName(popupClassName, className)}
      {...props}
    />
  );
}

function MenuSubContent({
  className,
  sideOffset = 2,
  ...props
}: ComponentProps<typeof MenuSubContentRoot>) {
  const instant = useContext(InstantContext);
  return (
    <MenuSubContentRoot
      sideOffset={sideOffset}
      data-instant={instant ? "" : undefined}
      className={withClassName(popupClassName, className)}
      {...props}
    />
  );
}

// Muted at rest, ink with the row; red on a destructive item, sage when `accent` (a set pin).
function ItemIcon({ icon, accent }: { icon?: IconSvgElement; accent?: boolean }) {
  if (!icon) return null;
  return (
    <MenuItemIcon
      data-accent={accent ? "" : undefined}
      className="flex text-hk-muted in-data-highlighted:text-hk-ink in-data-destructive:text-hk-danger data-accent:text-hk-accent"
    >
      <Icon icon={icon} />
    </MenuItemIcon>
  );
}

const shortcutClassName = "ms-auto ps-6 text-hk-label tracking-wide text-hk-muted tabular-nums";

function ItemShortcut({ shortcut }: { shortcut?: string }) {
  if (!shortcut) return null;
  return <MenuShortcut className={shortcutClassName} />;
}

type MenuItemProps = ComponentProps<typeof MenuItemRoot> & {
  icon?: IconSvgElement;
  /** The icon in sage: something of yours that is on, like a set pin. */
  accent?: boolean;
  /** One muted line under the label, such as why the item can't be used. */
  description?: ReactNode;
};

function MenuItem({
  className,
  icon,
  accent,
  description,
  shortcut,
  children,
  ...props
}: MenuItemProps) {
  return (
    <MenuItemRoot
      shortcut={shortcut}
      className={withClassName(
        cn(popupItemClassName, description != null && "h-auto min-h-6.5 py-1"),
        className,
      )}
      {...props}
    >
      <ItemIcon icon={icon} accent={accent} />
      {description != null ? (
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate">{children as ReactNode}</span>
          <span className="text-hk-label text-hk-muted">{description}</span>
        </span>
      ) : (
        <span className="min-w-0 flex-1 truncate">{children as ReactNode}</span>
      )}
      <ItemShortcut shortcut={shortcut} />
    </MenuItemRoot>
  );
}

type MenuSubTriggerProps = ComponentProps<typeof MenuSubTriggerRoot> & { icon?: IconSvgElement };

function MenuSubTrigger({ className, icon, children, ...props }: MenuSubTriggerProps) {
  return (
    <MenuSubTriggerRoot className={withClassName(popupItemClassName, className)} {...props}>
      <ItemIcon icon={icon} />
      <span className="min-w-0 flex-1 truncate">{children as ReactNode}</span>
      <Icon icon={ArrowRight01Icon} size={12} className="ms-6 -me-0.5 text-hk-muted" />
    </MenuSubTriggerRoot>
  );
}

// A choice: a tick in the gutter marks the one in use.
// `shortcut`: a key that picks it while the menu is open, shown as typed (“1”, “⌫”); the menu's
// owner handles the key. `leading`: a picture before the name, such as a workspace's avatar.
function MenuRadioItem({
  className,
  shortcut,
  leading,
  children,
  ...props
}: ComponentProps<typeof MenuRadioItemRoot> & { shortcut?: string; leading?: ReactNode }) {
  return (
    <MenuRadioItemRoot className={withClassName(popupItemClassName, className)} {...props}>
      <MenuItemIndicator className="absolute start-1.5 flex">
        <Tick />
      </MenuItemIndicator>
      {leading}
      <span className="min-w-0 flex-1 truncate">{children as ReactNode}</span>
      {shortcut ? <span className={shortcutClassName}>{shortcut}</span> : null}
    </MenuRadioItemRoot>
  );
}

// Something on or off, such as a tool: a tick marks what is on, like a choice in use.
function MenuCheckboxItem({
  className,
  children,
  ...props
}: ComponentProps<typeof MenuCheckboxItemRoot>) {
  return (
    <MenuCheckboxItemRoot className={withClassName(popupItemClassName, className)} {...props}>
      <MenuItemIndicator className="absolute start-1.5 flex">
        <Tick />
      </MenuItemIndicator>
      <span className="min-w-0 flex-1 truncate">{children as ReactNode}</span>
    </MenuCheckboxItemRoot>
  );
}

function MenuGroupLabel({ className, ...props }: ComponentProps<typeof MenuGroupLabelRoot>) {
  return (
    <MenuGroupLabelRoot className={withClassName(popupLabelClassName, className)} {...props} />
  );
}

function MenuSeparator({ className, ...props }: ComponentProps<typeof MenuSeparatorRoot>) {
  return (
    <MenuSeparatorRoot className={withClassName(popupSeparatorClassName, className)} {...props} />
  );
}

export {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuContextTrigger,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
  createMenuController,
};
export type { MenuItemProps };
