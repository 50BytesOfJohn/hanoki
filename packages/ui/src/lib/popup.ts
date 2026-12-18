import { cn } from "./cn";

// The menu material (DECISIONS.md, Context menus): Frost, 4 px padding, 10 px radius, Soft motion.
// Shared by Menu, Select and Popover so every popup is one material.
const popupClassName = cn(
  // Where rows start, set per popup so a submenu inside a menu with icons keeps its own edge.
  "[--hk-item-start:22px] [--hk-item-bare:22px] data-has-icons:[--hk-item-start:8px] data-has-icons:[--hk-item-bare:32px]",
  "min-w-55 max-w-80 rounded-hk-xl bg-hk-glass p-1 text-hk-ui text-hk-ink shadow-hk-pop outline-none backdrop-blur-[24px] backdrop-saturate-150 select-none",
  "origin-(--transform-origin) transition-[opacity,scale] duration-(--hk-motion-menu-in) ease-hk",
  "data-starting-style:scale-95 data-starting-style:opacity-0 data-nested:data-starting-style:scale-100",
  "data-ending-style:opacity-0 data-ending-style:duration-(--hk-motion-menu-out)",
  // Submenus fade only, quicker; a menu opened from the keyboard, or again straight after one
  // closed, appears at once (DECISIONS.md, Context menus: fast paths).
  "data-nested:duration-(--hk-motion-menu-sub) data-instant:transition-none",
);

// A row in a popup list. Choices put a 12 px tick in a 22 px gutter; menus with icons start the
// icon at 8 px and the label at 32 px, so every label in one menu starts on one edge.
const popupItemClassName = cn(
  "relative flex h-6.5 w-full cursor-default items-center gap-2 rounded-hk-sm ps-(--hk-item-bare) pe-3 text-hk-soft outline-none",
  "data-has-icon:ps-(--hk-item-start)",
  "data-highlighted:bg-hk-pressed data-highlighted:text-hk-ink data-open:bg-hk-pressed data-open:text-hk-ink",
  "data-disabled:opacity-40 aria-disabled:opacity-40",
  "data-destructive:text-hk-danger data-destructive:data-highlighted:bg-hk-danger-soft data-destructive:data-highlighted:text-hk-danger",
);

const popupLabelClassName =
  "flex h-6 items-center ps-(--hk-item-start) pe-2 text-hk-label text-hk-muted";
const popupSeparatorClassName = "mx-2 my-1 h-px bg-hk-hair";

export { popupClassName, popupItemClassName, popupLabelClassName, popupSeparatorClassName };
