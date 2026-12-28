// MediaViewer: pictures and videos at full size, one at a time, inside a large Dialog's DialogFill.
// Swipe or use the arrow keys to move, double-click or pinch to zoom.
// const viewer = useRef<MediaViewerHandle>(null);
// <MediaViewer ref={viewer} items={items} index={index} onIndexChange={setIndex} />
// Arrow keys reach it only while it has focus; a dialog passes them on with viewer.current.prev().
import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import {
  useMemo,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type SyntheticEvent,
} from "react";
import Lightbox, {
  useController,
  useNavigationState,
  type ControllerRef,
  type GenericSlide,
} from "yet-another-react-lightbox";
import Inline from "yet-another-react-lightbox/plugins/inline";
import Zoom from "yet-another-react-lightbox/plugins/zoom";

import { cn } from "../lib/cn";
import { Button } from "./button";
import { VideoStill, type MediaAlbumItem } from "./media";
import { VideoPlayer } from "./media-player";

type MediaViewerHandle = ControllerRef;

interface VideoSlide extends GenericSlide {
  type: "hk-video";
  item: MediaAlbumItem;
}

declare module "yet-another-react-lightbox" {
  interface SlideTypes {
    "hk-video": VideoSlide;
  }
}

const PLUGINS = [Inline, Zoom];

const STYLES = { root: { "--yarl__color_backdrop": "var(--hk-surface)" } };

function MediaViewer({
  ref,
  items,
  index,
  onIndexChange,
}: {
  ref?: ForwardedRef<MediaViewerHandle>;
  items: readonly MediaAlbumItem[];
  index: number;
  onIndexChange: (index: number) => void;
}) {
  const slides = useMemo(
    () =>
      items.map((item) =>
        item.kind === "video"
          ? { type: "hk-video" as const, item }
          : { src: item.src, alt: item.name, width: item.width, height: item.height },
      ),
    [items],
  );
  const hasMany = items.length > 1;
  return (
    <Lightbox
      plugins={PLUGINS}
      slides={slides}
      styles={STYLES}
      index={index}
      on={{ view: ({ index: next }) => onIndexChange(next) }}
      controller={{ ref: ref ?? null, closeOnEscape: false }}
      carousel={{ finite: true, preload: 1, padding: 0, spacing: "10%" }}
      animation={{ swipe: 260, navigation: 180 }}
      toolbar={{ buttons: [] }}
      zoom={{ maxZoomPixelRatio: 3 }}
      render={{
        buttonZoom: () => null,
        buttonPrev: () => (hasMany ? <Step direction="prev" /> : null),
        buttonNext: () => (hasMany ? <Step direction="next" /> : null),
        slide: ({ slide, offset }) =>
          slide.type === "hk-video" ? (
            <VideoSlideView item={slide.item} isCurrent={offset === 0} />
          ) : undefined,
      }}
    />
  );
}

function Step({ direction }: { direction: "prev" | "next" }) {
  const { prev, next } = useController();
  const { prevDisabled, nextDisabled } = useNavigationState();
  const isPrev = direction === "prev";
  if (isPrev ? prevDisabled : nextDisabled) return null;
  return (
    <Button
      size="l"
      variant="secondary"
      icon={isPrev ? ArrowLeft01Icon : ArrowRight01Icon}
      label={isPrev ? "Previous" : "Next"}
      onClick={() => (isPrev ? prev() : next())}
      className={cn("absolute inset-y-0 my-auto", isPrev ? "start-2" : "end-2")}
    />
  );
}

// Dragging or using the arrows on a control belongs to it, not to the gallery.
function keepFromGallery(event: SyntheticEvent) {
  event.stopPropagation();
}

function keepArrowsFromGallery(event: KeyboardEvent) {
  const isRange = event.target instanceof Element && event.target.closest("media-time-range");
  if (isRange && event.key.startsWith("Arrow")) event.stopPropagation();
}

function VideoSlideView({ item, isCurrent }: { item: MediaAlbumItem; isCurrent: boolean }) {
  const [hasFailed, setHasFailed] = useState(false);
  if (hasFailed) {
    return (
      <p className="grid size-full place-items-center p-6 text-center text-hk-ui wrap-anywhere text-hk-muted">
        {item.name} can’t be shown
      </p>
    );
  }
  const ratio = item.width && item.height ? item.width / item.height : 16 / 9;
  return (
    <div className="grid size-full place-items-center @container-size">
      <div
        className="overflow-clip rounded-hk-lg"
        style={{ aspectRatio: ratio, width: `min(100cqw, 100cqh * ${ratio})` }}
        onPointerDown={keepFromGallery}
        onKeyDown={keepArrowsFromGallery}
      >
        {isCurrent ? (
          <VideoPlayer
            src={item.src}
            name={item.name}
            autoPlay
            onError={() => setHasFailed(true)}
          />
        ) : (
          <VideoStill src={item.src} className="size-full object-contain" />
        )}
      </div>
    </div>
  );
}

export { MediaViewer };
export type { MediaViewerHandle };
