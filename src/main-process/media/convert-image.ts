import { nativeImage } from "electron";

const MAX_EDGE = 2048;

/**
 * A picture the app can't draw, such as an iPhone's HEIC, as the system draws it. Null on Linux,
 * which has no such service.
 */
export async function convertImage(filePath: string): Promise<Uint8Array | null> {
  if (process.platform === "linux") return null;
  const image = await nativeImage.createThumbnailFromPath(filePath, {
    width: MAX_EDGE,
    height: MAX_EDGE,
  });
  return image.isEmpty() ? null : image.toJPEG(90);
}
