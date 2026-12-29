// The player for one video, on Media Chrome's controls. Loaded only where one is shown. Sound has
// its own, AudioPlayer.
// <VideoPlayer src={url} name="river.mp4" width={1920} height={1080} />
// Starting one pauses the one that was playing.
import {
  FullScreenIcon,
  MinimizeScreenIcon,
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
import type { CSSProperties } from "react";

import { cn } from "../lib/cn";
import { playAlone } from "../lib/play-alone";
import type { IconSvgElement } from "./icon";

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
        onPlay={playAlone}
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

export { VideoPlayer };
