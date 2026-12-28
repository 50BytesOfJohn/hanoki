// Players for one video or one sound, on Media Chrome's controls. Loaded only where one is shown.
// <VideoPlayer src={url} name="river.mp4" width={1920} height={1080} />
// <AudioPlayer src={url} title="Nocturne" artist="Chopin" cover={coverUrl} />
// Starting one pauses the one that was playing.
import {
  FullScreenIcon,
  MinimizeScreenIcon,
  MusicNote01Icon,
  PauseIcon,
  PlayIcon,
  VolumeHighIcon,
  VolumeLowIcon,
  VolumeMute02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  MediaControlBar,
  MediaController,
  MediaFullscreenButton,
  MediaMuteButton,
  MediaPlayButton,
  MediaTimeDisplay,
  MediaTimeRange,
} from "media-chrome/react";
import { useState } from "react";
import type { CSSProperties, SyntheticEvent } from "react";

import { cn } from "../lib/cn";
import type { IconSvgElement } from "./icon";

let playing: HTMLMediaElement | null = null;

function pauseOther({ currentTarget }: SyntheticEvent<HTMLMediaElement>) {
  if (playing !== currentTarget) playing?.pause();
  playing = currentTarget;
}

const controlVars = {
  "--media-control-background": "transparent",
  "--media-control-hover-background": "transparent",
  "--media-font-family": "var(--hk-font-ui)",
  "--media-font-size": "12px",
  "--media-font-weight": "400",
  "--media-control-height": "20px",
  "--media-button-icon-width": "16px",
  "--media-button-icon-height": "16px",
  "--media-range-track-height": "3px",
  "--media-range-track-border-radius": "2px",
  "--media-range-thumb-width": "10px",
  "--media-range-thumb-height": "10px",
  "--media-time-range-buffered-color": "transparent",
  "--media-tooltip-display": "none",
} as CSSProperties;

const videoVars = {
  ...controlVars,
  "--media-primary-color": "var(--hk-on-photo)",
  "--media-text-color": "var(--hk-on-photo)",
  "--media-range-bar-color": "var(--hk-on-photo)",
  "--media-range-thumb-background": "var(--hk-on-photo)",
  "--media-range-track-background": "color-mix(in oklab, var(--hk-on-photo) 30%, transparent)",
  "--media-focus-box-shadow": "inset 0 0 0 2px var(--hk-on-photo)",
} as CSSProperties;

const audioVars = {
  ...controlVars,
  "--media-primary-color": "var(--hk-ink)",
  "--media-text-color": "var(--hk-muted)",
  "--media-range-bar-color": "var(--hk-ink)",
  "--media-range-thumb-background": "var(--hk-ink)",
  "--media-range-track-background": "var(--hk-strong)",
  "--media-focus-box-shadow": "0 0 0 2px var(--hk-ring)",
} as CSSProperties;

// The base styles take away the padding Media Chrome gives its own elements.
const controlClassName = "rounded-hk-md p-1.5";

// Media Chrome fills the icons it is given; Hugeicons are drawn with strokes.
function SlotIcon({ slot, icon, solid }: { slot: string; icon: IconSvgElement; solid?: boolean }) {
  return (
    <HugeiconsIcon
      slot={slot}
      icon={icon}
      size={16}
      strokeWidth={1.6}
      aria-hidden
      className={solid ? "fill-current" : "fill-none"}
    />
  );
}

function PlayButton({ className }: { className?: string }) {
  return (
    <MediaPlayButton className={cn(controlClassName, className)}>
      <SlotIcon slot="play" icon={PlayIcon} solid />
      <SlotIcon slot="pause" icon={PauseIcon} solid />
    </MediaPlayButton>
  );
}

function VideoPlayer({
  src,
  name,
  width,
  height,
  autoPlay,
  className,
  onError,
}: {
  src: string;
  name: string;
  width?: number;
  height?: number;
  autoPlay?: boolean;
  className?: string;
  onError?: () => void;
}) {
  return (
    <MediaController
      data-slot="video-player"
      aria-label={name}
      // The arrows move through a gallery, or scroll the page.
      hotkeys="noarrowleft noarrowright noarrowup noarrowdown"
      className={cn("@container block size-full overflow-clip bg-transparent", className)}
      style={videoVars}
    >
      <video
        slot="media"
        src={autoPlay ? src : `${src}#t=0.1`}
        width={width}
        height={height}
        preload="metadata"
        autoPlay={autoPlay}
        playsInline
        onPlay={pauseOther}
        onError={onError}
        className="size-full object-contain"
      />
      <MediaControlBar className="w-full items-center bg-linear-to-t from-(--hk-photo-scrim) to-transparent px-1 pt-6 pb-1">
        <PlayButton />
        <MediaTimeRange className="mx-2 min-w-0 flex-1 @max-[14rem]:invisible" />
        <MediaTimeDisplay showDuration className="px-2 tabular-nums @max-[14rem]:hidden" />
        <MediaMuteButton className={controlClassName}>
          <SlotIcon slot="off" icon={VolumeMute02Icon} />
          <SlotIcon slot="low" icon={VolumeLowIcon} />
          <SlotIcon slot="medium" icon={VolumeLowIcon} />
          <SlotIcon slot="high" icon={VolumeHighIcon} />
        </MediaMuteButton>
        <MediaFullscreenButton className={controlClassName}>
          <SlotIcon slot="enter" icon={FullScreenIcon} />
          <SlotIcon slot="exit" icon={MinimizeScreenIcon} />
        </MediaFullscreenButton>
      </MediaControlBar>
    </MediaController>
  );
}

function AudioPlayer({
  src,
  title,
  artist,
  cover,
  className,
  onError,
}: {
  src: string;
  title: string;
  artist?: string;
  cover?: string;
  className?: string;
  onError?: () => void;
}) {
  const [hasCover, setHasCover] = useState(true);
  return (
    <MediaController
      audio
      data-slot="audio-player"
      aria-label={title}
      hotkeys="noarrowleft noarrowright noarrowup noarrowdown"
      className={cn("block w-full rounded-hk-lg bg-hk-island", className)}
      style={audioVars}
    >
      <audio slot="media" src={src} preload="metadata" onPlay={pauseOther} onError={onError} />
      <div className="flex w-full min-w-0 items-center gap-2 p-2">
        <span className="grid size-10 shrink-0 place-items-center overflow-clip rounded-hk-sm bg-hk-hover text-hk-muted">
          {cover && hasCover ? (
            <img
              src={cover}
              alt=""
              draggable={false}
              onError={() => setHasCover(false)}
              className="size-full object-cover"
            />
          ) : (
            <HugeiconsIcon icon={MusicNote01Icon} size={16} strokeWidth={1.6} aria-hidden />
          )}
        </span>
        <PlayButton className="rounded-full" />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex min-w-0 items-baseline gap-2 px-1">
            <span
              title={artist ? `${title}, ${artist}` : title}
              className="min-w-0 truncate text-hk-ui text-hk-ink"
            >
              {title}
              {artist ? <span className="text-hk-muted"> {artist}</span> : null}
            </span>
            <MediaTimeDisplay showDuration className="ms-auto shrink-0 p-0 tabular-nums" />
          </div>
          <MediaTimeRange className="mx-1 h-5 w-auto" />
        </div>
      </div>
    </MediaController>
  );
}

export { AudioPlayer, VideoPlayer };
