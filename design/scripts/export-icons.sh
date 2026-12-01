#!/usr/bin/env bash
# Exports PNG sizes, macOS .icns and Windows .ico from the icon SVGs.
# Needs: Google Chrome (headless render), ImageMagick (`magick`), and macOS `iconutil` for .icns.
# Run from the repo root after `node design/scripts/build-assets.mjs`.
set -euo pipefail

ICON_DIR="$(cd "$(dirname "$0")/../brand/icon" && pwd)"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

render() { # render <svg> <out.png> at 1024×1024 with a transparent background
  printf '<!doctype html><style>html,body{margin:0;background:transparent}img{display:block}</style><img src="%s" width="1024" height="1024">' "file://$ICON_DIR/$1" > "$TMP/r.html"
  "$CHROME" --headless=new --disable-gpu --allow-file-access-from-files --hide-scrollbars \
    --default-background-color=00000000 --window-size=1024,1024 --screenshot="$2" "file://$TMP/r.html" >/dev/null 2>&1
}

render icon.svg "$TMP/full.png"
render icon-small.svg "$TMP/small.png"
render icon-square.svg "$TMP/square.png"

mkdir -p "$ICON_DIR/png"
for s in 16 32; do magick "$TMP/small.png" -filter Lanczos -resize ${s}x${s} "$ICON_DIR/png/icon-$s.png"; done
for s in 48 64 128 256 512 1024; do magick "$TMP/full.png" -filter Lanczos -resize ${s}x${s} "$ICON_DIR/png/icon-$s.png"; done
magick "$TMP/square.png" -filter Lanczos -resize 512x512 "$ICON_DIR/png/icon-square-512.png"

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

# Windows .ico and web favicon.ico
magick "$ICON_DIR"/png/icon-{16,32,48,64,128,256}.png "$ICON_DIR/hanoki.ico"
magick "$ICON_DIR"/png/icon-{16,32,48}.png "$ICON_DIR/favicon.ico"
echo "Exported icons to $ICON_DIR"
