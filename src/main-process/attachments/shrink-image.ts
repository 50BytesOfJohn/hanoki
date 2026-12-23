import { nativeImage } from "electron";

/** The same limits the composer keeps to. */
const MAX_EDGE = 2048;
const MAX_BYTES = 3.5 * 1024 * 1024;

/** A picture from disk small enough for a model to take. Null when it can't be made to fit. */
export function shrinkImage(data: Uint8Array): Uint8Array | null {
  const image = nativeImage.createFromBuffer(Buffer.from(data));
  // Electron only opens PNG and JPEG here; others go as they are when they aren't too heavy.
  if (image.isEmpty()) return data.byteLength <= MAX_BYTES ? data : null;
  const { width, height } = image.getSize();
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  if (scale === 1 && data.byteLength <= MAX_BYTES) return data;
  const resized = image.resize({
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    quality: "best",
  });
  const png = resized.toPNG();
  return png.byteLength <= MAX_BYTES ? png : resized.toJPEG(90);
}
