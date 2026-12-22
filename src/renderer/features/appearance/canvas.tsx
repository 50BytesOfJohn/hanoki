import { scrimFor } from "./scrim";
import { tintKey, useAppearance } from "./store";

// What the frame's controls sit on: "clear" when an image or the desktop shows through.
export function useCanvasGround() {
  return useAppearance(({ preferences, url }) =>
    preferences.material !== "opaque" || (url && preferences.opacity > 0) ? "clear" : "solid",
  );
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
