// Providers shrink pictures to about this size anyway, and refuse ones much over 3.5 MB.
const MAX_IMAGE_EDGE = 2048;
const MAX_IMAGE_BYTES = 3.5 * 1024 * 1024;
const RESIZABLE = /^image\/(png|jpeg|webp|gif)$/;

/** The file's bytes, with a large picture made small enough for a model to take. */
export async function readFileForAttachment(file: File): Promise<ArrayBuffer> {
  if (!RESIZABLE.test(file.type)) return file.arrayBuffer();
  // A picture the browser can't draw goes as it is; the store says what is wrong with it.
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file.arrayBuffer();
  try {
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= MAX_IMAGE_BYTES) return await file.arrayBuffer();
    const resized = await draw(
      bitmap,
      scale,
      file.type === "image/jpeg" ? "image/jpeg" : "image/png",
    );
    // A detailed picture is still too heavy as a PNG.
    const fits = resized.size <= MAX_IMAGE_BYTES;
    return await (fits ? resized : await draw(bitmap, scale, "image/jpeg")).arrayBuffer();
  } finally {
    bitmap.close();
  }
}

async function draw(bitmap: ImageBitmap, scale: number, type: "image/png" | "image/jpeg") {
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(bitmap.width * scale)),
    Math.max(1, Math.round(bitmap.height * scale)),
  );
  const context = canvas.getContext("2d")!;
  if (type === "image/jpeg") {
    // JPEG has no transparency, and would turn it black.
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.convertToBlob({ type, quality: 0.9 });
}
