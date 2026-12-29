import { useRef } from "react";
import { useStore } from "zustand";
import { Button } from "@hanoki/ui/components/button";
import {
  SettingsGroup,
  SettingsHeader,
  SettingsMessage,
  SettingsRow,
  SettingsValue,
} from "@hanoki/ui/components/settings";
import { ColorField } from "@hanoki/ui/components/color-field";
import { Slider } from "@hanoki/ui/components/slider";
import { Switch } from "@hanoki/ui/components/switch";
import { GLOBAL_SCOPE, type AppearanceScope } from "@/features/appearance/scope";
import { previewWindow } from "@/features/appearance/shown";
import { getAppearance, tintKey } from "@/features/appearance/store";
import { MascotSprite } from "@/features/mascot/mascot-sprite";
import { getMascot, mascots } from "@/features/mascot/registry";
import { getMascotPreferences } from "@/features/mascot/store";
import { OptionSelect } from "./option-select";

const effects = [
  { id: "none", label: "Original" },
  { id: "dither", label: "Dither" },
  { id: "ascii", label: "ASCII" },
  { id: "pixel", label: "Pixelate" },
  { id: "noise", label: "Noise" },
] as const;

const themes = [
  { id: "neutral", label: "Neutral" },
  { id: "image", label: "From background image" },
  { id: "custom", label: "Custom" },
] as const;

const mascotOptions = mascots.map(({ id, name }) => ({ id, label: name }));

const percent = (value: number) => `${value}%`;

export function AppearanceSection() {
  return (
    <>
      <SettingsHeader
        title="Appearance"
        description="Changes apply as you go."
        actions={<PreviewWindowButton scope={GLOBAL_SCOPE} />}
      />
      <AppearanceSettings scope={GLOBAL_SCOPE} />
    </>
  );
}

export function PreviewWindowButton({ scope }: { scope: AppearanceScope }) {
  return <Button onClick={() => previewWindow(scope)}>Preview window</Button>;
}

/** Every appearance setting, for the app or for one workspace. */
export function AppearanceSettings({ scope }: { scope: AppearanceScope }) {
  const picker = useRef<HTMLInputElement>(null);
  const appearance = getAppearance(scope);
  const { preferences, busy, error, effect } = useStore(appearance.store);
  const tintSetting = tintKey(preferences.material);
  const windows = window.electronAPI.platform === "win32";
  const materials = [
    { id: "opaque", label: "Default" },
    ...(windows ? [] : ([{ id: "transparent", label: "Transparent" }] as const)),
    { id: "blur", label: windows ? "Mica" : "Blurred" },
    { id: "frost", label: windows ? "Acrylic" : "Frosted glass" },
  ] as const;
  return (
    <>
      <SettingsGroup title="Canvas">
        <SettingsRow inline title="Theme" control={<SettingsValue>Dark</SettingsValue>} />
        <SettingsRow
          title="Window background"
          keywords="transparent canvas blur frosted glass mica acrylic"
          description={
            window.electronAPI.canvasMaterialsSupported
              ? "Behind the sidebars and tabs. Pages stay solid unless you make them see-through."
              : "Window effects need macOS or Windows 11 22H2 or later."
          }
          control={
            window.electronAPI.canvasMaterialsSupported ? (
              <OptionSelect
                label="Window background"
                value={preferences.material}
                options={materials}
                onChange={(material) => appearance.change({ material })}
              />
            ) : (
              <SettingsValue>Default</SettingsValue>
            )
          }
        />
        {preferences.material !== "opaque" ? (
          <SettingsRow
            title="Window tint"
            description="Lower the tint to see more of what’s behind Hanoki."
            control={
              <Slider
                label="Window tint"
                value={preferences[tintSetting]}
                format={percent}
                onValueChange={(tint) => appearance.preview({ [tintSetting]: tint })}
                onValueCommit={(tint) => appearance.change({ [tintSetting]: tint })}
              />
            }
          />
        ) : null}
        {preferences.material !== "opaque" || preferences.hasImage ? (
          <SettingsRow
            title="Page transparency"
            keywords="background chat see-through"
            description={
              preferences.material === "opaque"
                ? "Lets a soft blur of the image into chats and notes. Image opacity sets how strong it is."
                : "Lets what’s behind the window into chats and notes. Dark backgrounds read best."
            }
            control={
              <Slider
                label="Page transparency"
                max={80}
                value={preferences.pageTransparency}
                format={percent}
                onValueChange={(pageTransparency) => appearance.preview({ pageTransparency })}
                onValueCommit={(pageTransparency) => appearance.change({ pageTransparency })}
              />
            }
          />
        ) : null}
        <SettingsRow
          inline
          title="Grain"
          keywords="noise texture canvas"
          control={
            <Switch
              aria-label="Grain"
              checked={preferences.grain}
              onCheckedChange={(grain) => appearance.change({ grain })}
            />
          }
        />
        <SettingsRow
          title="Grain strength"
          keywords="noise visibility canvas"
          control={
            <Slider
              label="Grain strength"
              min={0}
              max={200}
              disabled={!preferences.grain}
              value={preferences.strength}
              format={percent}
              onValueChange={(strength) => appearance.preview({ strength })}
              onValueCommit={(strength) => appearance.change({ strength })}
            />
          }
        />
      </SettingsGroup>
      <SettingsGroup title="Theme colour">
        <SettingsRow
          title="Tint"
          keywords="theme color colour accent wallpaper personalise"
          description={
            preferences.theme === "image" && !preferences.imageColor
              ? "This image has no strong colour, so the theme stays neutral."
              : "Colours the window, pages and menus. Text stays as easy to read."
          }
          control={
            <OptionSelect
              label="Tint"
              value={preferences.theme}
              options={
                preferences.hasImage ? themes : themes.filter((theme) => theme.id !== "image")
              }
              onChange={(theme) => appearance.change({ theme })}
            />
          }
        />
        {preferences.theme === "custom" ? (
          <SettingsRow
            title="Tint colour"
            keywords="theme color custom hex"
            description="Hanoki uses its hue and keeps its own brightness."
            control={
              <ColorField
                label="Tint colour"
                value={preferences.themeColor}
                onValueChange={(themeColor) => appearance.preview({ themeColor })}
                onValueCommit={(themeColor) => appearance.change({ themeColor })}
              />
            }
          />
        ) : null}
        {preferences.theme !== "neutral" ? (
          <SettingsRow
            title="Tint strength"
            keywords="theme color colour"
            control={
              <Slider
                label="Tint strength"
                value={preferences.themeStrength}
                format={percent}
                onValueChange={(themeStrength) => appearance.preview({ themeStrength })}
                onValueCommit={(themeStrength) => appearance.change({ themeStrength })}
              />
            }
          />
        ) : null}
      </SettingsGroup>
      <SettingsGroup title="Background image">
        <SettingsRow
          title="Image"
          keywords="canvas background wallpaper photo dither pixel ASCII noise"
          control={
            <div className="flex items-center gap-2">
              <input
                ref={picker}
                type="file"
                hidden
                accept="image/png,image/jpeg,image/webp,image/avif"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void appearance.setImage(effect, file);
                }}
              />
              {preferences.hasImage ? (
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void appearance.removeImage()}
                >
                  Remove
                </Button>
              ) : null}
              <Button disabled={busy} onClick={() => picker.current?.click()}>
                {busy ? "Working…" : preferences.hasImage ? "Replace image" : "Choose image"}
              </Button>
            </div>
          }
        />
        {error ? <SettingsMessage tone="error">{error}</SettingsMessage> : null}
        {preferences.hasImage ? (
          <>
            <SettingsRow
              title="Image effect"
              keywords="background dither ASCII pixel noise"
              control={
                <OptionSelect
                  label="Image effect"
                  options={effects}
                  value={effect}
                  disabled={busy}
                  onChange={(next) => void appearance.setImage(next)}
                />
              }
            />
            <SettingsRow
              title="Image opacity"
              description="Bright images are dimmed so text stays readable."
              keywords="background transparency"
              control={
                <Slider
                  label="Image opacity"
                  value={preferences.opacity}
                  format={percent}
                  onValueChange={(opacity) => appearance.preview({ opacity })}
                  onValueCommit={(opacity) => appearance.change({ opacity })}
                />
              }
            />
          </>
        ) : null}
      </SettingsGroup>
      <MascotSettings scope={scope} />
      <SettingsGroup>
        <SettingsRow
          title="Reset appearance"
          description="Restore the default canvas, grain and neutral theme, and remove the saved image."
          control={
            <Button disabled={busy} onClick={() => void appearance.removeImage(true)}>
              Reset to defaults
            </Button>
          }
        />
      </SettingsGroup>
    </>
  );
}

function MascotSettings({ scope }: { scope: AppearanceScope }) {
  const store = getMascotPreferences(scope);
  const { enabled, mascotId } = useStore(store);
  const mascot = getMascot(mascotId);
  return (
    <SettingsGroup title="Mascot">
      <SettingsRow
        inline
        title="Show a mascot"
        keywords="pet companion bush elf fire mage owl night owl paper fox origami geode rock crystal pixel animation status bar bottom bar"
        description="A small companion that wanders along the bottom bar. It stands still when your system reduces motion."
        control={
          <Switch
            aria-label="Show a mascot"
            checked={enabled}
            onCheckedChange={(next) => store.setState({ enabled: next })}
          />
        }
      />
      {enabled ? (
        <SettingsRow
          title="Mascot"
          keywords="pet companion bush elf fire mage owl night owl paper fox origami geode rock crystal pixel"
          control={
            <div className="flex items-center gap-3">
              <MascotSprite mascot={mascot} />
              <OptionSelect
                label="Mascot"
                value={mascot.id}
                options={mascotOptions}
                onChange={(id) => store.setState({ mascotId: id })}
              />
            </div>
          }
        />
      ) : null}
    </SettingsGroup>
  );
}
