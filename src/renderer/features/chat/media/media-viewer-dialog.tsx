import * as React from "react";
import { LinkSquare02Icon } from "@hugeicons/core-free-icons";
import { Button } from "@hanoki/ui/components/button";
import {
  Dialog,
  DialogBar,
  DialogBarContext,
  DialogContent,
  DialogFill,
  DialogTitle,
} from "@hanoki/ui/components/dialog";
import type { MediaAlbumItem } from "@hanoki/ui/components/media";
import { MediaViewer, type MediaViewerHandle } from "@hanoki/ui/components/media-viewer";
import type { ShownMedia } from "@shared/chat/media";

import { getOpenLabel, openShownMedia } from "./open-shown-media";
import { createShownMediaMenu, ShownMediaArea, ShownMediaMenu } from "./shown-media-menu";

/** Pictures and videos from a reply at full size, in the same large dialog as the chat's map. */
export function MediaViewerDialog({
  media,
  items,
  initialIndex,
  onClose,
}: {
  media: readonly ShownMedia[];
  items: readonly MediaAlbumItem[];
  initialIndex: number;
  onClose: () => void;
}) {
  const [index, setIndex] = React.useState(initialIndex);
  const [menu] = React.useState(createShownMediaMenu);
  const viewer = React.useRef<MediaViewerHandle>(null);
  const current = media[index];
  if (!current) return null;

  // The viewer handles arrows itself while it has focus; from the bar they come through here.
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowLeft" && index > 0) viewer.current?.prev();
    if (event.key === "ArrowRight" && index < media.length - 1) viewer.current?.next();
  };

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent size="l" initialFocus="content" onKeyDown={onKeyDown}>
        <DialogBar
          tools={
            <Button
              icon={LinkSquare02Icon}
              label={getOpenLabel(current)}
              onClick={() => openShownMedia(current)}
            />
          }
        >
          <DialogTitle className="min-w-0 truncate">{current.name}</DialogTitle>
          {media.length > 1 ? (
            <DialogBarContext className="shrink-0 tabular-nums">
              {index + 1} of {media.length}
            </DialogBarContext>
          ) : null}
        </DialogBar>
        <ShownMediaArea controller={menu} item={current} render={<DialogFill />}>
          <MediaViewer ref={viewer} items={items} index={index} onIndexChange={setIndex} />
        </ShownMediaArea>
        <ShownMediaMenu controller={menu} />
      </DialogContent>
    </Dialog>
  );
}
