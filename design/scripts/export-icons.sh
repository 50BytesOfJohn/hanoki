#!/usr/bin/env bash
# Run after build-assets.mjs. ImageMagick 7, plus iconutil for macOS.
set -euo pipefail
cd "$(dirname "$0")/../.."
ICON_DIR=design/brand/icon
PNG="$ICON_DIR/png"
LOGO=design/brand/logo
MASTER=design/brand/src/bush.png
WEB=apps/web/public
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$PNG" "$LOGO/png"

for file in "$LOGO"/{lockup-mono-,wordmark}*.svg; do
  magick -background none "$file" -resize 1600x -depth 8 -strip "$LOGO/png/$(basename "$file" .svg).png"
done

export_icons() {
  # Extract the original grain from the high-contrast center of the approved tile.
  magick "$MASTER" -crop 776x420+232+402 +repage -alpha off \
    \( +clone -colorspace Gray -level 33%,46% \) -compose CopyOpacity -composite \
    -compose Over -background none -gravity center -extent 894x894 -strip "$LOGO/png/mark.png"

  # Dock layout. Development and production use the same rendered tile.
  magick "$MASTER" -resize 824x824 -background none -gravity center \
    -extent 1024x1024 -strip "$TMP/mac.png"
  # Extend the corner colours underneath the rounded artwork for system masks.
  magick "$MASTER" -resize 1024x1024 -write mpr:master \
    -resize 64x64 -blur 0x7 -alpha off -resize 1024x1024 mpr:master -composite -write mpr:base \
    -resize 64x64 -blur 0x3 -resize 1024x1024 mpr:base \
    \( mpr:master -alpha extract -resize 64x64 -blur 0x3 -level 60%,99% -resize 1024x1024 \) \
    -composite -strip "$PNG/icon-square-1024.png"
  magick "$PNG/icon-square-1024.png" -resize 512x512 -strip "$PNG/icon-square-512.png"
  for s in 16 32 48 64 128 256 512 1024; do
    magick "$TMP/mac.png" -resize "${s}x${s}" -strip "PNG32:$PNG/icon-$s.png"
    magick "$MASTER" -resize "${s}x${s}" -strip "$TMP/round-$s.png"
  done
  # macOS .icns
  if command -v iconutil >/dev/null; then
    SET="$TMP/hanoki.iconset"; mkdir -p "$SET"
    cp "$ICON_DIR/png/icon-16.png" "$SET/icon_16x16.png"
    cp "$ICON_DIR/png/icon-32.png" "$SET/icon_16x16@2x.png"
    cp "$ICON_DIR/png/icon-32.png" "$SET/icon_32x32.png"
    cp "$ICON_DIR/png/icon-64.png" "$SET/icon_32x32@2x.png"
    for s in 128 256 512; do
      cp "$ICON_DIR/png/icon-$s.png" "$SET/icon_${s}x${s}.png"
      cp "$ICON_DIR/png/icon-$((s * 2)).png" "$SET/icon_${s}x${s}@2x.png"
    done
    iconutil -c icns "$SET" -o "$ICON_DIR/hanoki.icns"
  fi

  # Windows and web use the full tile without macOS padding.
  magick "$TMP"/round-{16,32,48,64,128,256}.png "$ICON_DIR/hanoki.ico"
  magick "$TMP"/round-{16,32,48}.png "$ICON_DIR/favicon.ico"
  if command -v iconutil >/dev/null; then
    cp "$ICON_DIR/hanoki.icns" assets/icons/icon.icns
  fi
  cp "$ICON_DIR/hanoki.ico" assets/icons/icon.ico
  cp "$TMP/round-512.png" assets/icons/icon.png
  cp "$PNG/icon-1024.png" assets/icons/icon-macos.png
  cp "$PNG/icon-square-1024.png" assets/icons/icon-composer.icon/Assets/icon.png
  cp "$PNG/icon-square-1024.png" assets/logo.png

  for file in "$LOGO"/mark-{small,mono}*.svg; do
    magick -background none -size 1024x1024 "$file" -depth 8 -strip "$LOGO/png/$(basename "$file" .svg).png"
  done
  cp "$LOGO/png/mark.png" "$LOGO/png/mark-dark.png"
  magick "$LOGO/png/mark.png" -resize 512x512 -strip "$WEB/hanoki-mark.png"
  cp "$WEB/hanoki-mark.png" src/renderer/assets/hanoki-mark.png
  cp "$ICON_DIR/favicon.ico" "$WEB/favicon.ico"
  for s in 16 32 48; do cp "$TMP/round-$s.png" "$WEB/favicon-${s}x$s.png"; done
  magick "$PNG/icon-square-1024.png" -resize 180x180 -strip "$WEB/apple-touch-icon.png"
  magick "$MASTER" -resize 192x192 -strip "$WEB/icon-192.png"
  cp "$TMP/round-512.png" "$WEB/icon-512.png"
  # The artwork is within the central 80% diameter safe area.
  cp "$PNG/icon-square-512.png" "$WEB/icon-maskable-512.png"
}

if [[ "${1:-}" != --wordmarks-only ]]; then export_icons; fi

# Transparent header lockups and wide media. Bake in the real grain at display sizes.
for mode in light dark; do
  suffix=""
  if [[ "$mode" == dark ]]; then suffix=-dark; fi
  magick "$LOGO/png/mark.png" -trim +repage -resize 543x \
    \( "$LOGO/png/wordmark$suffix.png" -trim +repage -resize x385 \) \
    -gravity center -background none +smush 147 -strip "$TMP/$mode.png"
  magick "$TMP/$mode.png" -resize 1600x -strip "$LOGO/png/lockup$suffix.png"
  cp "$LOGO/png/lockup$suffix.png" "$WEB/wordmark-$mode.png"
  magick "$WEB/wordmark-$mode.png" -define webp:lossless=true "$WEB/wordmark-$mode.webp"
  # The site header shows it 140 px wide.
  if [[ "$mode" == dark ]]; then
    magick "$WEB/wordmark-$mode.png" -resize 480x -quality 90 "$WEB/wordmark-$mode-480.webp"
  fi
  magick "$TMP/$mode.png" -gravity center -background none -extent 2172x724 \
    -strip "assets/logo-and-text-$mode-bg.png"
done
backdrop=design/brand/src/media-background.png
magick "$backdrop" -resize 2172x724! \( "$TMP/dark.png" -resize 1330x \) \
  -gravity center -composite -strip assets/banner.png
cp assets/banner.png "$WEB/hanoki-banner.png"
magick "$backdrop" -resize 1280x640! \( "$TMP/dark.png" -resize 830x \) \
  -gravity center -composite -strip assets/frame-86.png
magick "$backdrop" -resize 1200x630! \( "$TMP/dark.png" -resize 770x \) \
  -gravity center -geometry +0-48 -composite \
  -font design/brand/src/outfit/Outfit-515.ttf -pointsize 42 -fill '#ECE9E3' \
  -annotate +0+115 'Good things grow in quiet places.' -strip "$WEB/og-image.png"
# What the site shares: some chat apps skip previews over 300 KB.
magick "$WEB/og-image.png" -quality 86 -sampling-factor 4:4:4 -interlace JPEG "$WEB/og-image.jpg"
echo "Exported Hanoki logos and media"
