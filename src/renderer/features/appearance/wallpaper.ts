import { QuantizerCelebi, Score } from "@material/material-color-utilities";
import { glareOf } from "./scrim";

/** What the theme takes from an image. */
export interface Wallpaper {
  // How light its bright parts are, 0–255. Sets the scrim.
  glare: number;
  // The two colours that suit an interface best, of clearly different hues. Fewer, or none, when
  // the image doesn't have them.
  colors: string[];
  // A small blurred copy for behind the page.
  soft: Blob | null;
}

const SAMPLE = 64;
const SOFT = 256;

export function colorsOf(data: Uint8ClampedArray): string[] {
  const pixels: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 255)
      pixels.push(((255 << 24) | (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]) >>> 0);
  }
  if (pixels.length === 0) return [];
  // Zero is transparent black, which no pixel here can be: it means nothing was colourful enough.
  return Score.score(QuantizerCelebi.quantize(pixels, 128), { desired: 2, fallbackColorARGB: 0 })
    .filter((color) => color !== 0)
    .map((color) => `#${(color & 0xffffff).toString(16).padStart(6, "0")}`);
}

/** Sampled small, so fine texture (dither, ASCII) counts as the tone it averages to. */
export async function readWallpaper(image: Blob): Promise<Wallpaper> {
  try {
    const bitmap = await createImageBitmap(image);
    const small = new OffscreenCanvas(SAMPLE, SAMPLE).getContext("2d")!;
    small.imageSmoothingQuality = "high";
    small.drawImage(bitmap, 0, 0, SAMPLE, SAMPLE);
    const { data } = small.getImageData(0, 0, SAMPLE, SAMPLE);

    // Blurred once here: a live blur behind a scrolling page would cost frames.
    const height = Math.max(1, Math.round((SOFT * bitmap.height) / bitmap.width));
    const canvas = new OffscreenCanvas(SOFT, height);
    const soft = canvas.getContext("2d")!;
    const blur = 10;
    soft.filter = `blur(${blur}px)`;
    // Drawn past the edges, where the blur would otherwise fade out.
    soft.drawImage(bitmap, -blur * 2, -blur * 2, SOFT + blur * 4, height + blur * 4);
    bitmap.close();
    return {
      glare: glareOf(data),
      colors: colorsOf(data),
      soft: await canvas.convertToBlob({ type: "image/webp", quality: 0.95 }),
    };
  } catch {
    return { glare: 0, colors: [], soft: null };
  }
}
