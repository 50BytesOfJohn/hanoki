// The player for one sound (DECISIONS.md, Music player): Moonlit, a line that turns into a wave near
// the knob while it plays, under a soft light. Starting one pauses the one that was playing.
// <AudioPlayer
//   src={url}
//   title="Nocturne"
//   artist="Chopin"
//   cover={coverUrl}
//   duration={214}   seconds, when known ahead: shown before the file is read
//   menu={<MenuItem icon={LinkSquare02Icon} onSelect={open}>Open</MenuItem>}
// />
import { MoreHorizontalIcon, PauseIcon, PlayIcon } from "@hugeicons/core-free-icons";
import { Button as ButtonRoot } from "@ui-sdk/react/button";
import {
  Slider,
  SliderControl,
  SliderThumb,
  SliderTrack,
  type SliderValueChangeDetails,
} from "@ui-sdk/react/slider";
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

import { cn } from "../lib/cn";
import { formatMediaTime } from "../lib/media-time";
import { playAlone } from "../lib/play-alone";
import {
  getWaveLength,
  getWavePath,
  WAVE_FRAME_MS,
  WAVE_FRAMES,
  WAVE_HEIGHT,
} from "../lib/song-wave";
import { Button } from "./button";
import { Icon } from "./icon";
import { Menu, MenuContent, MenuTrigger } from "./menu";

const KNOB_WIDTH = 12;
const KEY_STEP = 5;
const LARGE_KEY_STEP = 30;
const DRAG_STEP = 0.1;
// The wave's fade, then its strip can go.
const SETTLE_MS = 300;

type AudioRef = RefObject<HTMLAudioElement | null>;

function AudioPlayer({
  src,
  title,
  artist,
  cover,
  duration: knownDuration,
  menu,
  className,
  onError,
}: {
  src: string;
  title: string;
  artist?: string;
  cover?: string;
  duration?: number;
  menu?: ReactNode;
  className?: string;
  onError?: () => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLSpanElement>(null);
  const [isOn, setIsOn] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [readDuration, setReadDuration] = useState<number>();
  const [failedCover, setFailedCover] = useState<string>();
  const isSeen = useIsSeen(root);
  const [wasSeen, setWasSeen] = useState(false);
  if (isSeen && !wasSeen) setWasSeen(true);
  const hasCover = Boolean(cover) && failedCover !== cover;

  const toggle = () => {
    const element = audio.current;
    if (!element) return;
    if (!element.paused) element.pause();
    // A file that can't play is reported by the element's error event.
    else element.play()?.catch(() => {});
  };
  const readLength = () => {
    const length = audio.current?.duration ?? 0;
    if (Number.isFinite(length) && length > 0) setReadDuration(length);
  };

  return (
    <div
      ref={root}
      role="group"
      aria-label={title}
      data-slot="audio-player"
      data-playing={isMoving ? "" : undefined}
      className={cn(
        "group/player relative isolate flex h-14 w-full min-w-0 items-center gap-2.5 rounded-hk-lg bg-hk-island p-2 text-hk-ui text-hk-ink",
        className,
      )}
    >
      <audio
        ref={audio}
        src={src}
        // Nothing is read until the player is near the screen, so a chat full of songs opens at once.
        preload={wasSeen ? "metadata" : "none"}
        onPlay={(event) => {
          playAlone(event);
          setIsOn(true);
        }}
        onPlaying={() => setIsMoving(true)}
        onWaiting={() => setIsMoving(false)}
        onPause={() => {
          setIsOn(false);
          setIsMoving(false);
        }}
        onDurationChange={readLength}
        onError={onError}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-1 overflow-clip rounded-[inherit] opacity-20 transition-opacity duration-600 ease-hk group-data-playing/player:opacity-100 motion-reduce:transition-none rtl:-scale-x-100 forced-colors:hidden"
      >
        <span
          ref={light}
          className="absolute start-14.5 top-9.5 size-0 group-data-playing/player:will-change-transform rtl:start-auto rtl:left-14.5"
        >
          <span className="absolute -top-15 -left-30 h-30 w-60 bg-[image:var(--hk-canvas-grain),radial-gradient(closest-side,var(--hk-song-light),transparent)] mask-[radial-gradient(closest-side,#000,transparent)] bg-size-[128px_128px,auto] bg-blend-overlay" />
        </span>
      </span>
      <ButtonRoot
        aria-label={isOn ? "Pause" : "Play"}
        onClick={toggle}
        data-cover={hasCover ? "" : undefined}
        className="relative grid size-10 shrink-0 cursor-default place-items-center overflow-clip rounded-hk-sm bg-hk-hover text-hk-ink outline-0 outline-offset-2 outline-hk-ring before:absolute before:inset-0 before:transition-colors before:duration-(--hk-motion-fast) hover:before:bg-hk-hover focus-visible:outline-2 data-cover:text-(--hk-on-photo) data-cover:before:z-1 data-cover:before:bg-(--hk-photo-scrim) data-cover:before:opacity-80 data-cover:hover:before:bg-(--hk-photo-scrim) data-cover:hover:before:opacity-100"
      >
        {hasCover ? (
          <img
            src={cover}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setFailedCover(cover)}
            className="absolute inset-0 size-full object-cover"
          />
        ) : null}
        <Icon icon={isOn ? PauseIcon : PlayIcon} className="relative z-1 fill-current" />
      </ButtonRoot>
      <SongLine
        audio={audio}
        light={light}
        title={title}
        artist={artist}
        duration={readDuration ?? knownDuration}
        isMoving={isMoving}
        isSeen={isSeen}
      />
      {menu ? <MoreMenu menu={menu} title={title} /> : null}
    </div>
  );
}

const MoreMenu = memo(function MoreMenu({ menu, title }: { menu: ReactNode; title: string }) {
  return (
    <Menu>
      <MenuTrigger render={<Button icon={MoreHorizontalIcon} label="More" />} />
      <MenuContent aria-label={title} align="end">
        {menu}
      </MenuContent>
    </Menu>
  );
});

// The name, the time and the timeline. What moves is placed straight on the elements, by one timer
// that runs only while it plays in view; React draws again only when the time shown changes.
function SongLine({
  audio,
  light,
  title,
  artist,
  duration,
  isMoving,
  isSeen,
}: {
  audio: AudioRef;
  light: RefObject<HTMLSpanElement | null>;
  title: string;
  artist?: string;
  duration?: number;
  isMoving: boolean;
  isSeen: boolean;
}) {
  const line = useRef<HTMLDivElement>(null);
  const played = useRef<HTMLSpanElement>(null);
  const rest = useRef<HTMLSpanElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const tail = useRef<HTMLSpanElement>(null);
  const strip = useRef<SVGSVGElement>(null);
  const placed = useRef({ width: 0, x: -1, length: -1, frame: 0 });
  const scrubTime = useRef<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [time, setTime] = useState(0);
  const gradientId = useId();
  const isReduced = useReducedMotion();
  const isWaving = isMoving && isSeen && !isScrubbing && !isReduced;
  const hasStrip = useLinger(isWaving, SETTLE_MS);

  const place = useCallback(() => {
    const element = audio.current;
    if (!element) return;
    const now = scrubTime.current ?? element.currentTime;
    // Whole seconds, or finer for a short sound, where a second is a long way on the line.
    const grain = duration ? Math.min(1, duration / 100) : 1;
    setTime(scrubTime.current ?? Math.floor(now / grain) * grain);

    const last = placed.current;
    if (!last.width) return;
    const share = duration ? Math.min(1, now / duration) : 0;
    const density = window.devicePixelRatio || 1;
    const x = Math.round((KNOB_WIDTH / 2 + share * (last.width - KNOB_WIDTH)) * density) / density;
    if (x === last.x) return;
    last.x = x;
    const length = getWaveLength(x);
    const move = `translateX(${x}px)`;
    if (knob.current) knob.current.style.transform = move;
    if (light.current) light.current.style.transform = move;
    // One pixel of overlap hides the seam with the tail, which is the same colour there.
    const plain = Math.max(0, x - length + (length ? 1 : 0));
    if (played.current) played.current.style.transform = `scaleX(${plain / last.width})`;
    if (rest.current) rest.current.style.transform = `scaleX(${1 - x / last.width})`;
    if (length === last.length) return;
    last.length = length;
    if (tail.current) tail.current.style.width = `${length}px`;
    drawStrip(strip.current, length);
  }, [audio, light, duration]);

  useLayoutEffect(() => {
    const element = line.current;
    if (!element) return;
    const measure = () => {
      // Zero in a hidden tab: the last real width still holds.
      if (!element.clientWidth || element.clientWidth === placed.current.width) return;
      placed.current.width = element.clientWidth;
      placed.current.x = -1;
      place();
    };
    placed.current.x = -1;
    measure();
    place();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [place]);

  useLayoutEffect(() => {
    if (hasStrip) drawStrip(strip.current, placed.current.length);
  }, [hasStrip]);

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const events = ["seeking", "seeked", "ended", "loadedmetadata", "pause"] as const;
    for (const name of events) element.addEventListener(name, place);
    return () => {
      for (const name of events) element.removeEventListener(name, place);
    };
  }, [audio, place]);

  useEffect(() => {
    if (!isMoving || !isSeen) return;
    place();
    const timer = setInterval(
      () => {
        if (document.hidden) return;
        place();
        if (!isWaving || !strip.current) return;
        const last = placed.current;
        last.frame = (last.frame + 1) % WAVE_FRAMES;
        strip.current.style.transform = `translateY(${-last.frame * WAVE_HEIGHT}px)`;
      },
      isWaving ? WAVE_FRAME_MS : WAVE_FRAME_MS * 5,
    );
    return () => clearInterval(timer);
  }, [isMoving, isSeen, isWaving, place]);

  const endScrub = useCallback(() => {
    scrubTime.current = null;
    setIsScrubbing(false);
    place();
  }, [place]);

  // A drag that ends where it began, or is given up with Escape, commits nothing.
  useEffect(() => {
    if (!isScrubbing) return;
    const endLater = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      setTimeout(endScrub);
    };
    const events = ["pointerup", "pointercancel", "keydown"] as const;
    for (const name of events) window.addEventListener(name, endLater, true);
    return () => {
      for (const name of events) window.removeEventListener(name, endLater, true);
    };
  }, [isScrubbing, endScrub]);

  const seek = (to: number) => {
    const element = audio.current;
    if (!element || !duration) return;
    element.currentTime = Math.min(duration, Math.max(0, to));
    place();
  };
  const change = (value: number, { reason }: SliderValueChangeDetails) => {
    if (reason === "drag" || reason === "track-press") {
      scrubTime.current = value;
      setIsScrubbing(true);
      place();
      return;
    }
    const by = value - time;
    const isStep = reason === "step-key" || reason === "accessibility-adjust";
    if (isStep && Math.abs(by) < 1.5 * DRAG_STEP) {
      seek((audio.current?.currentTime ?? 0) + Math.sign(by) * KEY_STEP);
    } else seek(value);
  };

  return (
    <div className="@container flex min-w-0 flex-1 flex-col">
      <div className="flex h-5 min-w-0 items-center gap-2">
        <span
          title={artist ? `${title}, ${artist}` : title}
          className="min-w-0 flex-1 truncate leading-5"
        >
          {title}
          {artist ? <span className="text-hk-muted"> {artist}</span> : null}
        </span>
        <span dir="ltr" className="shrink-0 text-hk-label text-hk-muted tabular-nums">
          {formatMediaTime(Math.floor(time))}
          {duration ? (
            <span className="@max-[12.5rem]:hidden"> / {formatMediaTime(duration)}</span>
          ) : null}
        </span>
      </div>
      <Slider
        value={Math.min(time, duration ?? 0)}
        max={duration ?? 1}
        step={DRAG_STEP}
        largeStep={LARGE_KEY_STEP}
        thumbAlignment="edge"
        disabled={!duration}
        format={(value: number) => formatMediaTime(Math.floor(value))}
        onValueChange={change}
        onValueCommit={(value) => {
          if (scrubTime.current === null) return;
          scrubTime.current = null;
          seek(value);
          setIsScrubbing(false);
        }}
        className="group/line h-5 w-full"
      >
        <SliderControl className="h-full">
          <SliderTrack className="h-full">
            <div
              ref={line}
              aria-hidden
              className="pointer-events-none absolute inset-0 rtl:-scale-x-100"
            >
              <span className="absolute inset-x-0 top-2 h-1 overflow-clip rounded-full">
                <span
                  ref={rest}
                  className="absolute inset-0 origin-right bg-hk-strong transition-colors duration-(--hk-motion-fast) group-hover/line:bg-hk-twig forced-colors:bg-[GrayText]!"
                />
                <span
                  ref={played}
                  className="absolute inset-0 origin-left [transform:scaleX(0)] bg-linear-to-r from-(--hk-switch-fill-start) to-(--hk-switch-fill) group-data-playing/player:will-change-transform group-data-disabled/line:hidden forced-colors:bg-[Highlight]"
                />
              </span>
              <span
                ref={knob}
                className="absolute inset-y-0 left-0 w-0 group-data-playing/player:will-change-transform group-data-disabled/line:hidden"
              >
                <span ref={tail} className="absolute inset-y-0 right-0">
                  <span
                    data-hidden={isWaving ? "" : undefined}
                    className="absolute inset-x-0 top-2 h-1 bg-linear-to-r from-(--hk-switch-fill) to-(--hk-song-head) transition-opacity duration-200 ease-hk data-hidden:opacity-0 motion-reduce:transition-none forced-colors:bg-[Highlight]"
                  />
                  {hasStrip ? (
                    <span
                      data-slot="audio-player-wave"
                      data-settling={isWaving ? undefined : ""}
                      className="absolute inset-0 overflow-hidden transition-[opacity,scale] duration-300 ease-hk data-settling:scale-y-20 data-settling:opacity-0 starting:scale-y-20 starting:opacity-0"
                    >
                      <svg
                        ref={strip}
                        height={WAVE_FRAMES * WAVE_HEIGHT}
                        className="block w-full will-change-transform"
                      >
                        <linearGradient id={gradientId}>
                          <stop stopColor="var(--hk-switch-fill)" />
                          <stop offset="1" stopColor="var(--hk-song-head)" />
                        </linearGradient>
                        <path
                          fill="none"
                          stroke={`url(#${gradientId})`}
                          strokeWidth="4"
                          className="forced-colors:stroke-[Highlight]"
                        />
                      </svg>
                    </span>
                  ) : null}
                </span>
                <span className="absolute top-[3px] left-0 h-3.5 w-3 -translate-x-1/2 rounded-[4px] bg-(--hk-switch-knob) bg-(image:--hk-switch-sheen) shadow-(--hk-switch-knob-shadow) outline-0 outline-offset-2 outline-hk-ring transition-[width] duration-(--hk-motion-switch) ease-hk group-has-focus-visible/line:outline-2 group-data-dragging/line:w-4 motion-reduce:transition-none forced-colors:bg-[ButtonText]" />
              </span>
            </div>
            <SliderThumb aria-label={`Seek ${title}`} className="top-[3px] h-3.5 w-3" />
          </SliderTrack>
        </SliderControl>
      </Slider>
    </div>
  );
}

function drawStrip(strip: SVGSVGElement | null, length: number) {
  strip?.lastElementChild?.setAttribute("d", length > 0 ? getWavePath(length) : "");
}

// Near the screen counts, so it is ready by the time it scrolls in.
function useIsSeen(ref: RefObject<HTMLElement | null>): boolean {
  const [isSeen, setIsSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => setIsSeen(entries.at(-1)?.isIntersecting ?? false),
      { rootMargin: "200px" },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return isSeen;
}

function useLinger(isActive: boolean, delay: number): boolean {
  const [lingers, setLingers] = useState(isActive);
  if (isActive && !lingers) setLingers(true);
  useEffect(() => {
    if (isActive) return;
    const timer = setTimeout(() => setLingers(false), delay);
    return () => clearTimeout(timer);
  }, [isActive, delay]);
  return isActive || lingers;
}

function useReducedMotion(): boolean {
  const [isReduced, setIsReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!query) return;
    const update = () => setIsReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isReduced;
}

export { AudioPlayer };
