import * as React from "react";
import {
  FileEmpty02Icon,
  Globe02Icon,
  Image01Icon,
  MusicNote01Icon,
  Video01Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hanoki/ui/components/icon";
import { MediaAlbum, MediaFile, type MediaAlbumItem } from "@hanoki/ui/components/media";
import { Stack } from "@hanoki/ui/components/stack";
import { summarizeAttachmentNames } from "@shared/chat/attachments";
import { isWebLink, type ShownMedia, type ShownMediaKind } from "@shared/chat/media";

import { getFileIcon } from "../attachments/stored-file";
import type { ShownMediaPart } from "./media-parts";
import { openShownMedia } from "./open-shown-media";
import {
  createShownMediaMenu,
  ShownMediaArea,
  ShownMediaMenu,
  ShownMediaMenuItems,
} from "./shown-media-menu";

const AudioPlayer = React.lazy(() =>
  import("@hanoki/ui/components/audio-player").then((module) => ({ default: module.AudioPlayer })),
);
const VideoPlayer = React.lazy(() =>
  import("@hanoki/ui/components/media-player").then((module) => ({ default: module.VideoPlayer })),
);
const MediaViewerDialog = React.lazy(() =>
  import("./media-viewer-dialog").then((module) => ({ default: module.MediaViewerDialog })),
);

const MAX_VIDEO_HEIGHT = 420;
const DEFAULT_VIDEO_WIDTH = 640;

type Visual = ShownMedia & { kind: "image" | "video"; url: string };

function isVisual(item: ShownMedia): item is Visual {
  return (item.kind === "image" || item.kind === "video") && Boolean(item.url);
}

/**
 * What the assistant shows with `showMedia`: pictures and videos first, as one gallery, then sound,
 * then files. A result never changes once it's there, so its calls' ids say whether to draw again.
 */
export const ShownMediaBlock = React.memo(
  function ShownMediaBlock({ parts }: { parts: readonly ShownMediaPart[] }) {
    const { visuals, albumItems, sounds, others, failed } = React.useMemo(
      () => sortShownMedia(parts),
      [parts],
    );
    const [openIndex, setOpenIndex] = React.useState<number | null>(null);
    const [menu] = React.useState(createShownMediaMenu);
    const [only] = visuals;

    return (
      <Stack gap="label" className="my-3 first:mt-0 last:mb-0">
        {only?.kind === "video" && visuals.length === 1 ? (
          <ShownMediaArea controller={menu} item={only} className="w-fit max-w-full">
            <SingleVideo item={only} />
          </ShownMediaArea>
        ) : (
          <MediaAlbum
            items={albumItems}
            onOpen={setOpenIndex}
            renderTile={(tile, index) => (
              <ShownMediaArea controller={menu} item={visuals[index]!} render={tile} />
            )}
          />
        )}
        {sounds.map((item) => (
          <ShownMediaArea key={item.source} controller={menu} item={item}>
            <Sound item={item} />
          </ShownMediaArea>
        ))}
        {others.map((item) => (
          <ShownMediaArea key={item.source} controller={menu} item={item}>
            <OtherFile item={item} />
          </ShownMediaArea>
        ))}
        {failed.length > 0 ? <FailedLine failed={failed} /> : null}
        <ShownMediaMenu controller={menu} />
        {openIndex === null ? null : (
          <React.Suspense fallback={null}>
            <MediaViewerDialog
              media={visuals}
              items={albumItems}
              initialIndex={openIndex}
              onClose={() => setOpenIndex(null)}
            />
          </React.Suspense>
        )}
      </Stack>
    );
  },
  (previous, next) =>
    previous.parts.length === next.parts.length &&
    previous.parts.every((part, index) => part.toolCallId === next.parts[index]?.toolCallId),
);

function sortShownMedia(parts: readonly ShownMediaPart[]) {
  // The same file shown by two calls in a row is still one file.
  const bySource = new Map(
    parts.flatMap(({ output }) => output.items).map((item) => [item.source, item]),
  );
  const items = [...bySource.values()];
  const visuals = items.filter(isVisual);
  const sounds = items.filter((item) => item.kind === "audio" && item.url);
  return {
    visuals,
    albumItems: visuals.map(
      ({ kind, source, name, url, width, height, duration }): MediaAlbumItem => ({
        key: source,
        kind,
        name,
        src: url,
        width,
        height,
        duration,
      }),
    ),
    sounds,
    others: items.filter((item) => !isVisual(item) && !sounds.includes(item)),
    failed: parts.flatMap(({ output }) => output.failed),
  };
}

function SingleVideo({ item }: { item: Visual }) {
  const [hasFailed, setHasFailed] = React.useState(false);
  if (hasFailed) return <OtherFile item={item} />;
  const ratio = item.width && item.height ? item.width / item.height : 16 / 9;
  // The box is there from the start, so the page stays still while the player loads.
  const width = Math.min(Math.max(item.width ?? 0, DEFAULT_VIDEO_WIDTH), MAX_VIDEO_HEIGHT * ratio);
  return (
    <div
      className="max-w-full overflow-clip rounded-hk-lg bg-hk-hover"
      style={{ width, aspectRatio: ratio }}
    >
      <React.Suspense fallback={null}>
        <VideoPlayer src={item.url} name={item.name} onError={() => setHasFailed(true)} />
      </React.Suspense>
    </div>
  );
}

function Sound({ item }: { item: ShownMedia }) {
  const [hasFailed, setHasFailed] = React.useState(false);
  if (hasFailed || !item.url) return <OtherFile item={item} />;
  return (
    <div className="h-14">
      <React.Suspense fallback={null}>
        <AudioPlayer
          src={item.url}
          title={item.title ?? item.name}
          artist={item.artist}
          cover={item.cover}
          duration={item.duration}
          menu={<ShownMediaMenuItems item={item} />}
          onError={() => setHasFailed(true)}
        />
      </React.Suspense>
    </div>
  );
}

const KIND_ICONS: Partial<Record<ShownMediaKind, IconSvgElement>> = {
  image: Image01Icon,
  video: Video01Icon,
  audio: MusicNote01Icon,
  page: Globe02Icon,
};

function OtherFile({ item }: { item: ShownMedia }) {
  const isLink = isWebLink(item.source);
  return (
    <MediaFile
      icon={
        KIND_ICONS[item.kind] ?? (item.mediaType ? getFileIcon(item.mediaType) : FileEmpty02Icon)
      }
      name={item.name}
      detail={
        [isLink ? new URL(item.source).hostname : null, formatBytes(item.bytes)]
          .filter(Boolean)
          .join(" · ") || undefined
      }
      onClick={() => openShownMedia(item)}
    />
  );
}

function FailedLine({ failed }: { failed: ShownMediaPart["output"]["failed"] }) {
  const names = failed.map(({ source }) => source.split(/[\\/]/).filter(Boolean).at(-1) ?? source);
  const { shown, more } = summarizeAttachmentNames(names);
  return (
    <p
      className="text-hk-label wrap-anywhere text-hk-muted"
      title={failed.map(({ source, error }) => `${source}\n${error}`).join("\n\n")}
    >
      Couldn’t show {names.slice(0, shown).join(", ")}
      {more > 0 ? ` and ${more} more` : null}
    </p>
  );
}

function formatBytes(bytes: number | undefined): string | null {
  if (!bytes) return null;
  const units = ["B", "KB", "MB", "GB"];
  const power = Math.min(units.length - 1, Math.floor(Math.log10(bytes) / 3));
  const value = bytes / 1000 ** power;
  return `${value < 10 && power > 0 ? value.toFixed(1) : Math.round(value)} ${units[power]}`;
}
