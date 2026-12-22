import { useRef } from "react";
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
import {
  changeCanvas,
  previewCanvas,
  removeImage,
  setImage,
  tintKey,
  useAppearance,
} from "@/features/appearance/store";
import { MascotSprite } from "@/features/mascot/mascot-sprite";
import { getMascot, mascots } from "@/features/mascot/registry";
import { useMascotPreferences } from "@/features/mascot/store";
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
  const picker = useRef<HTMLInputElement>(null);
  const { preferences, busy, error, effect } = useAppearance();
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
      <SettingsHeader
        title="Appearance"
        description="Changes apply as you go."
        actions={
          <Button onClick={() => useAppearance.setState({ preview: true })}>Preview window</Button>
        }
      />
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
                onChange={(material) => changeCanvas({ material })}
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
                onValueChange={(tint) => previewCanvas({ [tintSetting]: tint })}
                onValueCommit={(tint) => changeCanvas({ [tintSetting]: tint })}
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
                ? "Lets a soft blur of the image into chats and notes."
                : "Lets what’s behind the window into chats and notes. Dark backgrounds read best."
            }
            control={
              <Slider
                label="Page transparency"
                max={30}
                value={preferences.pageTransparency}
                format={percent}
                onValueChange={(pageTransparency) => previewCanvas({ pageTransparency })}
                onValueCommit={(pageTransparency) => changeCanvas({ pageTransparency })}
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
              onCheckedChange={(grain) => changeCanvas({ grain })}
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
              onValueChange={(strength) => previewCanvas({ strength })}
              onValueCommit={(strength) => changeCanvas({ strength })}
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
              onChange={(theme) => changeCanvas({ theme })}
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
                onValueChange={(themeColor) => previewCanvas({ themeColor })}
                onValueCommit={(themeColor) => changeCanvas({ themeColor })}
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
                onValueChange={(themeStrength) => previewCanvas({ themeStrength })}
                onValueCommit={(themeStrength) => changeCanvas({ themeStrength })}
              />
            }
          />
        ) : null}
      </SettingsGroup>
      <SettingsGroup title="Background image">
        <SettingsRow
          title="Image"
          description="Hanoki keeps a local copy. You can move the original."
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
                  if (file) void setImage(effect, file);
                }}
              />
              {preferences.hasImage ? (
                <Button variant="ghost" disabled={busy} onClick={() => void removeImage()}>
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
                  onChange={(next) => void setImage(next)}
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
                  onValueChange={(opacity) => previewCanvas({ opacity })}
                  onValueCommit={(opacity) => changeCanvas({ opacity })}
                />
              }
            />
          </>
        ) : null}
      </SettingsGroup>
      <MascotSettings />
      <SettingsGroup>
        <SettingsRow
          title="Reset appearance"
          description="Restore the default canvas, grain and neutral theme, and remove the saved image."
          control={
            <Button disabled={busy} onClick={() => void removeImage(true)}>
              Reset to defaults
            </Button>
          }
        />
      </SettingsGroup>
    </>
  );
}

function MascotSettings() {
  const { enabled, mascotId } = useMascotPreferences();
  const mascot = getMascot(mascotId);
  return (
    <SettingsGroup title="Mascot">
      <SettingsRow
        inline
        title="Show a mascot"
        keywords="pet companion bush elf fire mage pixel animation status bar bottom bar"
        description="A small companion that wanders along the bottom bar. It stands still when your system reduces motion."
        control={
          <Switch
            aria-label="Show a mascot"
            checked={enabled}
            onCheckedChange={(next) => useMascotPreferences.setState({ enabled: next })}
          />
        }
      />
      {enabled ? (
        <SettingsRow
          title="Mascot"
          keywords="pet companion bush elf fire mage pixel"
          control={
            <div className="flex items-center gap-3">
              <MascotSprite mascot={mascot} />
              <OptionSelect
                label="Mascot"
                value={mascot.id}
                options={mascotOptions}
                onChange={(id) => useMascotPreferences.setState({ mascotId: id })}
              />
            </div>
          }
        />
      ) : null}
    </SettingsGroup>
  );
}
