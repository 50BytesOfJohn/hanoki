import type { ImageEffect } from "./store";

const matrix = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

async function render(source: Blob, effect: ImageEffect) {
  const bitmap = await createImageBitmap(source);
  const scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  if (effect === "pixel" || effect === "ascii") {
    const ascii = effect === "ascii";
    const cols = Math.ceil(width / (ascii ? 9 : 14));
    const rows = Math.ceil(height / (ascii ? 15 : 14));
    const small = new OffscreenCanvas(cols, rows);
    const sample = small.getContext("2d")!;
    sample.imageSmoothingQuality = "high";
    sample.drawImage(canvas, 0, 0, cols, rows);
    ctx.clearRect(0, 0, width, height);
    if (ascii) {
      const glyphs = " .:-=+*#%@";
      const { data } = sample.getImageData(0, 0, cols, rows);
      ctx.font = "bold 15px monospace";
      ctx.textBaseline = "top";
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          const [r, g, b, a] = data.subarray(i, i + 4);
          const light = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
          ctx.fillStyle = `rgba(${r},${g},${b},${a / 255})`;
          ctx.fillText(glyphs[Math.round(light * (glyphs.length - 1))], x * 9, y * 15);
        }
      }
    } else {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, width, height);
    }
  } else if (effect === "noise" || effect === "dither") {
    const pixels = ctx.getImageData(0, 0, width, height);
    const { data } = pixels;
    for (let i = 0; i < data.length; i += 4) {
      if (effect === "noise") {
        const delta = (Math.random() - 0.5) * 110;
        for (let c = 0; c < 3; c++) data[i + c] += delta;
      } else {
        const x = (i / 4) % width;
        const y = Math.floor(i / 4 / width);
        const threshold = matrix[(y % 4) * 4 + (x % 4)];
        const light = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
        data[i] = data[i + 1] = data[i + 2] = light > (threshold + 0.5) * 16 ? 255 : 0;
      }
    }
    ctx.putImageData(pixels, 0, 0);
  }
  return canvas.convertToBlob({ type: "image/webp", quality: 0.92 });
}

self.onmessage = async ({ data }: { data: { source: Blob; effect: ImageEffect } }) => {
  try {
    // A File may still point to the original path. Persist an independent copy.
    const source =
      data.source instanceof File
        ? new Blob([await data.source.arrayBuffer()], { type: data.source.type })
        : data.source;
    const rendered = await render(source, data.effect);
    self.postMessage({ source, rendered, effect: data.effect });
  } catch {
    self.postMessage(null);
  }
};
