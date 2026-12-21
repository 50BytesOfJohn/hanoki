export type CanvasMaterial = "opaque" | "transparent" | "blur" | "frost";

export function supportsCanvasMaterial(platform: string, version: string) {
  return platform === "darwin" || (platform === "win32" && Number(version.split(".")[2]) >= 22621);
}

export function isCanvasMaterial(value: unknown, platform: string): value is CanvasMaterial {
  return (
    value === "opaque" ||
    value === "blur" ||
    value === "frost" ||
    (value === "transparent" && platform === "darwin")
  );
}
