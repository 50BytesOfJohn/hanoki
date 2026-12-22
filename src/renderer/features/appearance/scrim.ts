// The dark panel (#0F0F0F), and the lightest grey on which muted text still reads at 4.5:1.
const PANEL = 15;
const LIGHTEST = 71;

const linear = (value: number) => {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** The grey (0–255) as light as the image's bright parts: its 95th percentile, by luminance. */
export function glareOf(data: Uint8ClampedArray) {
  const light: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    const y =
      0.2126 * linear(data[i]) + 0.7152 * linear(data[i + 1]) + 0.0722 * linear(data[i + 2]);
    const grey = 255 * (y <= 0.0031308 ? y * 12.92 : 1.055 * y ** (1 / 2.4) - 0.055);
    const alpha = data[i + 3] / 255;
    light.push(grey * alpha + PANEL * (1 - alpha));
  }
  light.sort((a, b) => a - b);
  return light[Math.floor(light.length * 0.95)] ?? 0;
}

/** Measured small, so fine texture (dither, ASCII) counts as the tone it averages to. */
export async function measureGlare(image: Blob) {
  try {
    const size = 64;
    const bitmap = await createImageBitmap(image, {
      resizeWidth: size,
      resizeHeight: size,
      resizeQuality: "high",
    });
    const ctx = new OffscreenCanvas(size, size).getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return glareOf(ctx.getImageData(0, 0, size, size).data);
  } catch {
    return 0;
  }
}

/** How much panel to lay over an image at `opacity` percent. Dark images need none. */
export function scrimFor(glare: number, opacity: number) {
  const lift = ((glare - PANEL) * opacity) / 100;
  return lift <= LIGHTEST - PANEL ? 0 : 1 - (LIGHTEST - PANEL) / lift;
}
