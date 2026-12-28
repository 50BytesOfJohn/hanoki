import { WORKSPACE_AVATAR_EDGE } from "@shared/workspace/workspace-avatar";

/** Any picture the app can draw, cut to its middle square and made small enough to keep. */
export async function readAvatarFile(file: File): Promise<ArrayBuffer> {
  const url = URL.createObjectURL(file);
  try {
    // An <img> also reads SVG and follows a photo's rotation, unlike createImageBitmap on a file.
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error(
        /\.hei[cf]$/i.test(file.name)
          ? "HEIC photos don't work here. Try a JPEG or PNG."
          : "That image didn't open. Try another one.",
      );
    });
    const { naturalWidth: width, naturalHeight: height } = image;
    const side = Math.min(width, height);
    if (side === 0) throw new Error("That image didn't open. Try another one.");
    // An SVG is sharp at any size, whatever size it says it is.
    const isVector = file.type === "image/svg+xml";
    const edge = isVector ? WORKSPACE_AVATAR_EDGE : Math.min(WORKSPACE_AVATAR_EDGE, side);
    const canvas = new OffscreenCanvas(edge, edge);
    const context = canvas.getContext("2d")!;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, (width - side) / 2, (height - side) / 2, side, side, 0, 0, edge, edge);
    const blob = await canvas.convertToBlob({ type: "image/webp", quality: 0.9 });
    return await blob.arrayBuffer();
  } finally {
    URL.revokeObjectURL(url);
  }
}
