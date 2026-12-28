// Media: pictures and videos in a page, as one calm block.
// <MediaAlbum items={[{ key, kind: "image", name, src, width, height }]} onOpen={(index) => …} />
//   One item keeps its own shape; more become rows of equal height, in order. Past `max`, the last
//   tile says how many more there are. Sizes known ahead keep the page still while pictures load.
//   `renderTile` can wrap each tile, such as in a right-click menu's area.
// <MediaFile icon={Pdf01Icon} name="Plan.pdf" detail="PDF, 2 MB" onClick={open} />
//   Anything without a picture: a name to open.
import { PlayIcon } from "@hugeicons/core-free-icons";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps, CSSProperties, ReactElement, ReactNode } from "react";
import { computeRowsLayout, StaticPhotoAlbum, type Photo } from "react-photo-album";

import { cn } from "../lib/cn";
import { formatMediaTime } from "../lib/media-time";
import { Icon, type IconSvgElement } from "./icon";

type MediaAlbumItem = {
  key: string;
  kind: "image" | "video";
  name: string;
  src: string;
  width?: number;
  height?: number;
  // A video's length in seconds.
  duration?: number;
};

type AlbumPhoto = Photo & { item: MediaAlbumItem };

const SPACING = 6;
const ROW_HEIGHT = 168;
const MAX_ROW_HEIGHT = 260;
const MAX_SINGLE_HEIGHT = 420;
// The reading column, for the first paint; it is measured right after.
const COLUMN_WIDTH = 680;

const tileClassName =
  "relative block cursor-pointer overflow-clip rounded-hk-lg bg-hk-hover p-0 outline-0 outline-offset-2 outline-hk-ring focus-visible:outline-2";

function MediaAlbum({
  items,
  max = 12,
  onOpen,
  renderTile = (tile) => tile,
  className,
}: {
  items: readonly MediaAlbumItem[];
  max?: number;
  onOpen: (index: number) => void;
  renderTile?: (tile: ReactElement, index: number) => ReactElement;
  className?: string;
}) {
  const photos = useMemo(() => items.slice(0, max).map(toPhoto), [items, max]);
  const { ref, width } = useLastWidth();
  const model = useMemo(
    () => computeRowsLayout(photos, SPACING, 0, width, ROW_HEIGHT),
    [photos, width],
  );
  const [first] = items;
  if (!first) return null;
  if (items.length === 1) {
    return renderTile(
      <SingleTile item={first} onOpen={() => onOpen(0)} className={className} />,
      0,
    );
  }

  const more = items.length - photos.length;
  return (
    <div
      ref={ref}
      data-slot="media-album"
      className={cn("w-full", className)}
      style={{ maxWidth: getSingleRowWidth(photos) }}
    >
      <StaticPhotoAlbum
        layout="rows"
        model={model}
        onClick={({ index }) => onOpen(index)}
        render={{
          button: ({ className: albumClassName, ...props }, { photo, index }) => {
            const isMore = more > 0 && index === photos.length - 1;
            return renderTile(
              <button
                {...props}
                type="button"
                aria-label={
                  isMore ? `Show ${photo.item.name} and ${more} more` : getOpenLabel(photo.item)
                }
                className={cn(albumClassName, tileClassName)}
              />,
              index,
            );
          },
          image: ({ className: albumClassName, style }, { photo }) => (
            <TilePicture item={photo.item} className={albumClassName} style={style} />
          ),
          extras: (_props, { index }) =>
            more > 0 && index === photos.length - 1 ? (
              <span
                aria-hidden
                className="absolute inset-0 grid place-items-center bg-(--hk-photo-scrim) text-hk-title text-(--hk-on-photo) tabular-nums"
              >
                +{more}
              </span>
            ) : null,
        }}
      />
    </div>
  );
}

// The width while it can be seen. In a hidden tab it is zero, and an album laid out for that would be
// empty: the page would lose its height, and with it the reader's place. The library's own measuring
// does just that.
function useLastWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(COLUMN_WIDTH);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      if (element.clientWidth > 0) setWidth(element.clientWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

// Two pictures in a wide column would grow very tall if they had to fill it.
function getSingleRowWidth(photos: readonly AlbumPhoto[]): number {
  const ratios = photos.reduce((total, { width, height }) => total + width / height, 0);
  return Math.floor(ratios * MAX_ROW_HEIGHT + SPACING * (photos.length - 1));
}

// Rows can't hold a panorama or a tall screenshot whole, so those are cropped to a gentler shape.
function toPhoto(item: MediaAlbumItem): AlbumPhoto {
  const ratio = Math.min(2.4, Math.max(0.6, getRatio(item)));
  return { key: item.key, src: item.src, width: 1000 * ratio, height: 1000, item };
}

function getRatio({ kind, width, height }: MediaAlbumItem): number {
  return width && height ? width / height : kind === "video" ? 16 / 9 : 4 / 3;
}

function getOpenLabel(item: MediaAlbumItem): string {
  return `${item.kind === "video" ? "Play" : "Show"} ${item.name}`;
}

function SingleTile({
  item,
  onOpen,
  className,
  style,
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  item: MediaAlbumItem;
  onOpen: () => void;
}) {
  const ratio = getRatio(item);
  const width = Math.min(item.width ?? COLUMN_WIDTH, MAX_SINGLE_HEIGHT * ratio);
  return (
    <button
      {...props}
      type="button"
      data-slot="media-album"
      aria-label={getOpenLabel(item)}
      onClick={onOpen}
      className={cn(tileClassName, "max-w-full", className)}
      style={{ width, aspectRatio: ratio, ...style }}
    >
      <TilePicture item={item} className="size-full" />
    </button>
  );
}

function TilePicture({
  item,
  className,
  style,
}: {
  item: MediaAlbumItem;
  className?: string;
  style?: CSSProperties;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === item.src) {
    return (
      <span
        className={cn(
          "grid place-items-center p-3 text-center text-hk-label text-hk-muted",
          className,
        )}
        style={style}
      >
        <span className="line-clamp-3 wrap-anywhere">{item.name} can’t be shown</span>
      </span>
    );
  }
  const onError = () => setFailedSrc(item.src);
  const pictureClassName = cn(className, "object-cover");
  return item.kind === "video" ? (
    <>
      <VideoStill src={item.src} className={pictureClassName} style={style} onError={onError} />
      <VideoMarks duration={item.duration} />
    </>
  ) : (
    <img
      src={item.src}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={onError}
      className={pictureClassName}
      style={style}
    />
  );
}

// A video's first frame. Nothing is loaded until it is near the screen: unlike pictures, videos
// have no lazy loading of their own.
function VideoStill({ src, ...props }: ComponentProps<"video"> & { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [isNear, setIsNear] = useState(false);
  useEffect(() => {
    if (isNear || !ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setIsNear(true);
      },
      { rootMargin: "400px" },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [isNear]);
  return (
    <video
      ref={ref}
      // The very first frame is often black.
      src={isNear ? `${src}#t=0.1` : undefined}
      preload="metadata"
      muted
      playsInline
      tabIndex={-1}
      aria-hidden
      {...props}
    />
  );
}

function VideoMarks({ duration }: { duration?: number }) {
  return (
    <>
      <span
        aria-hidden
        className="absolute inset-0 m-auto grid size-10 place-items-center rounded-full bg-(--hk-photo-scrim) text-(--hk-on-photo)"
      >
        <Icon icon={PlayIcon} className="fill-current" />
      </span>
      {duration ? (
        <span
          aria-hidden
          className="absolute end-1.5 bottom-1.5 rounded-hk-sm bg-(--hk-photo-scrim) px-1.5 text-hk-label text-(--hk-on-photo) tabular-nums"
        >
          {formatMediaTime(duration)}
        </span>
      ) : null}
    </>
  );
}

function MediaFile({
  icon,
  name,
  detail,
  className,
  ...props
}: Omit<ComponentProps<"button">, "children" | "name"> & {
  icon: IconSvgElement;
  name: string;
  detail?: ReactNode;
}) {
  return (
    <button
      type="button"
      data-slot="media-file"
      className={cn(
        "flex h-10 w-full min-w-0 items-center gap-2 rounded-hk-lg bg-hk-island px-3 text-start text-hk-ui outline-0 outline-offset-2 outline-hk-ring transition-colors duration-(--hk-motion-fast) ease-hk hover:bg-hk-hover focus-visible:outline-2 motion-reduce:transition-none",
        className,
      )}
      {...props}
    >
      <Icon icon={icon} className="text-hk-muted" />
      <span title={name} className="min-w-0 truncate text-hk-ink">
        {name}
      </span>
      {detail ? (
        <span className="ms-auto shrink-0 ps-2 text-hk-label text-hk-muted">{detail}</span>
      ) : null}
    </button>
  );
}

export { MediaAlbum, MediaFile, VideoStill };
export type { MediaAlbumItem };
