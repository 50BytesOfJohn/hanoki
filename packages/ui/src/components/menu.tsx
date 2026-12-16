// Menu (DECISIONS.md, Context menus): actions get icons, choices get the seal.
// <Menu onAction={run}>
//   <MenuTrigger render={<Button icon={MoreHorizontalIcon} label="More" />} />
//   <MenuContent>
//     <MenuItem value="copy" icon={Copy01Icon} shortcut="mod+c">Copy</MenuItem>
//     <MenuSeparator />
//     <MenuItem value="trash" icon={Delete02Icon} destructive>Move to trash</MenuItem>
//   </MenuContent>
// </Menu>
// Right-click: wrap the area in <MenuContextTrigger>. One level of submenu: MenuSub.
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
  MenuSub,
  MenuSubContent as MenuSubContentRoot,
  MenuSubTrigger as MenuSubTriggerRoot,
  MenuTrigger,
  createMenuController,
} from "@ui-sdk/react/menu";
import type { ComponentProps, ReactNode } from "react";

import { withClassName } from "../lib/class-name";
import {
  popupClassName,
  popupItemClassName,
  popupLabelClassName,
  popupSeparatorClassName,
} from "../lib/popup";
import { Icon, type IconSvgElement } from "./icon";
import { Seal } from "./seal";

function Menu({ delay = 100, ...props }: ComponentProps<typeof MenuRoot>) {
  return <MenuRoot delay={delay} {...props} />;
}

function MenuContent({
  className,
  sideOffset = 4,
  ...props
}: ComponentProps<typeof MenuContentRoot>) {
  return (
    <MenuContentRoot
      sideOffset={sideOffset}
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
  return (
    <MenuSubContentRoot
      sideOffset={sideOffset}
      className={withClassName(popupClassName, className)}
      {...props}
    />
  );
}

function ItemIcon({ icon }: { icon?: IconSvgElement }) {
  if (!icon) return null;
  return (
    <MenuItemIcon className="flex text-hk-muted in-data-highlighted:text-hk-ink in-data-destructive:text-hk-danger">
      <Icon icon={icon} />
    </MenuItemIcon>
  );
}

const shortcutClassName = "ms-auto ps-6 text-hk-label tracking-wide text-hk-muted tabular-nums";

function ItemShortcut({ shortcut }: { shortcut?: string }) {
  if (!shortcut) return null;
  return <MenuShortcut className={shortcutClassName} />;
}

type MenuItemProps = ComponentProps<typeof MenuItemRoot> & { icon?: IconSvgElement };

function MenuItem({ className, icon, shortcut, children, ...props }: MenuItemProps) {
  return (
    <MenuItemRoot
      shortcut={shortcut}
      className={withClassName(popupItemClassName, className)}
      {...props}
    >
      <ItemIcon icon={icon} />
      <span className="min-w-0 flex-1 truncate">{children as ReactNode}</span>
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

// A choice: the seal in the gutter marks the one in use.
// `shortcut`: a key that picks it while the menu is open, shown as typed (“1”, “⌫”); the menu's
// owner handles the key.
function MenuRadioItem({
  className,
  shortcut,
  children,
  ...props
}: ComponentProps<typeof MenuRadioItemRoot> & { shortcut?: string }) {
  return (
    <MenuRadioItemRoot className={withClassName(popupItemClassName, className)} {...props}>
      <MenuItemIndicator className="absolute start-1.5 flex">
        <Seal />
      </MenuItemIndicator>
      <span className="min-w-0 flex-1 truncate">{children as ReactNode}</span>
      {shortcut ? <span className={shortcutClassName}>{shortcut}</span> : null}
    </MenuRadioItemRoot>
  );
}

// Something on or off, such as a tool: the seal marks what is on, like a choice in use.
function MenuCheckboxItem({
  className,
  children,
  ...props
}: ComponentProps<typeof MenuCheckboxItemRoot>) {
  return (
    <MenuCheckboxItemRoot className={withClassName(popupItemClassName, className)} {...props}>
      <MenuItemIndicator className="absolute start-1.5 flex">
        <Seal />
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
