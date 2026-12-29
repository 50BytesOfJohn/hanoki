import type * as React from "react";
import { Copy01Icon, Folder01Icon, LinkSquare02Icon } from "@hugeicons/core-free-icons";
import {
  createMenuController,
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuSeparator,
} from "@hanoki/ui/components/menu";
import { canOpenMediaFile, isWebLink, type ShownMedia } from "@shared/chat/media";

import { SHOW_IN_FOLDER_LABEL } from "@/lib/platform";
import { openShownMedia, showInFolder } from "./open-shown-media";

export type ShownMediaMenuController = ReturnType<typeof createShownMediaMenu>;

export function createShownMediaMenu() {
  return createMenuController<ShownMedia>();
}

/**
 * The right-click menu of what the assistant shows: a way to where it came from. One menu serves
 * every `ShownMediaArea` with the same controller.
 */
export function ShownMediaMenu({ controller }: { controller: ShownMediaMenuController }) {
  return (
    <Menu controller={controller}>
      <MenuContent aria-label="Media">
        {({ payload }) => (payload ? <ShownMediaMenuItems item={payload as ShownMedia} /> : null)}
      </MenuContent>
    </Menu>
  );
}

/** What the right-click menu and a player's More button both offer. */
export function ShownMediaMenuItems({ item }: { item: ShownMedia }) {
  const isLink = isWebLink(item.source);
  return (
    <>
      {isLink || canOpenMediaFile(item.source) ? (
        <MenuItem icon={LinkSquare02Icon} onSelect={() => openShownMedia(item)}>
          {isLink ? "Open in browser" : "Open"}
        </MenuItem>
      ) : null}
      {isLink ? null : (
        <MenuItem icon={Folder01Icon} onSelect={() => showInFolder(item)}>
          {SHOW_IN_FOLDER_LABEL}
        </MenuItem>
      )}
      <MenuSeparator />
      <MenuItem icon={Copy01Icon} onSelect={() => void navigator.clipboard.writeText(item.source)}>
        {isLink ? "Copy link" : "Copy path"}
      </MenuItem>
    </>
  );
}

/** Where a right click opens the menu for `item`: a box around its children, or `render` itself. */
export function ShownMediaArea({
  item,
  ...props
}: Pick<React.ComponentProps<typeof MenuContextTrigger>, "render" | "className" | "children"> & {
  controller: ShownMediaMenuController;
  item: ShownMedia;
}) {
  return <MenuContextTrigger payload={item} {...props} />;
}
