import type { CSSProperties } from "react";
import { scrimFor } from "./scrim";
import { tintKey, useAppearance } from "./store";

// What the frame's controls sit on: "clear" when an image or the desktop shows through.
export function useCanvasGround() {
  return useAppearance(({ preferences, url }) =>
    preferences.material !== "opaque" || (url && preferences.opacity > 0) ? "clear" : "solid",
  );
}

const mix = (token: string, percent: number) =>
  `color-mix(in srgb, var(${token}) ${percent.toFixed(1)}%, transparent)`;

// The page's ground with some of the canvas in it. In the default window that is the blurred copy
// of the image, dimmed as the canvas dims it and fixed to the window, so split panes and the page's
// head line up. Over a window material the page itself is see-through, down to the desktop.
export function usePageGround(): { style?: CSSProperties; "data-hk-page"?: "clear" } {
  const { opacity, material, pageTransparency } = useAppearance((s) => s.preferences);
  const url = useAppearance((s) => s.softUrl);
  const scrim = useAppearance((s) => scrimFor(s.glare, opacity));
  if (pageTransparency === 0) return {};
  const surface = mix("--hk-surface", 100 - pageTransparency);
  if (material !== "opaque") return { ...pageStyle(surface), "data-hk-page": "clear" };
  if (!url || opacity === 0) return {};
  const panel = mix("--hk-panel", 100 - opacity * (1 - scrim));
  return pageStyle(
    `linear-gradient(${surface}, ${surface}), linear-gradient(${panel}, ${panel}), url("${url}") center / cover fixed`,
  );
}

function pageStyle(ground: string) {
  // SAFETY: CSSProperties has no custom properties, though React passes them through.
  return { style: { "--hk-page-canvas": ground } as CSSProperties };
}

export function Canvas({ frame = false }: { frame?: boolean }) {
  const preferences = useAppearance((s) => s.preferences);
  const { grain, strength, opacity, material } = preferences;
  const tint = preferences[tintKey(material)];
  const url = useAppearance((s) => s.url);
  const scrim = useAppearance((s) => scrimFor(s.glare, opacity));
  const translucent = frame && material !== "opaque";
  return (
    <div
      data-window-canvas={frame ? "" : undefined}
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
      style={{
        backgroundColor: !translucent
          ? "var(--hk-panel)"
          : tint === 0
            ? "transparent"
            : `color-mix(in srgb, var(--hk-panel) ${tint}%, transparent)`,
      }}
    >
      {url && opacity > 0 ? (
        <div
          className="absolute inset-0 bg-cover bg-center forced-colors:hidden"
          style={{ backgroundImage: `url("${url}")`, opacity: opacity / 100 }}
        />
      ) : null}
      {url && scrim > 0 ? (
        <div
          data-canvas-scrim=""
          className="absolute inset-0 bg-hk-panel forced-colors:hidden"
          style={{ opacity: scrim }}
        />
      ) : null}
      {grain && strength > 0 ? (
        <div
          className="absolute inset-0 hk-canvas"
          style={{ opacity: Math.min(strength, 100) / 100 }}
        />
      ) : null}
      {grain && strength > 100 ? (
        <div className="absolute inset-0 hk-canvas" style={{ opacity: (strength - 100) / 100 }} />
      ) : null}
    </div>
  );
}
