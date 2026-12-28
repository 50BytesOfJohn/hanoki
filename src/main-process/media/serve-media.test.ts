import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { parseRange, serveMediaFile } from "./serve-media";

const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
let folder: string;

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "hanoki-serve-"));
  await writeFile(path.join(folder, "dot.gif"), GIF);
  await writeFile(path.join(folder, "secret.png"), "not a picture");
});
afterAll(() => rm(folder, { recursive: true, force: true }));

describe("parseRange", () => {
  it.each([
    ["bytes=0-", { start: 0, end: 99 }],
    ["bytes=10-19", { start: 10, end: 19 }],
    ["bytes=90-500", { start: 90, end: 99 }],
    ["bytes=-10", { start: 90, end: 99 }],
    ["bytes=-500", { start: 0, end: 99 }],
    ["bytes=100-", "invalid"],
    ["bytes=20-10", "invalid"],
    ["bytes=0-1,5-6", null],
    ["bytes=-", null],
    [null, null],
  ])("reads %s", (range, expected) => {
    expect(parseRange(range, 100)).toEqual(expected);
  });
});

describe("serveMediaFile", () => {
  it("gives the whole file, or the part asked for", async () => {
    const file = path.join(folder, "dot.gif");
    const whole = await serveMediaFile(file, null);
    expect(whole?.status).toBe(200);
    expect(whole?.headers.get("content-type")).toBe("image/gif");
    expect(Buffer.from(await whole!.arrayBuffer()).equals(GIF)).toBe(true);

    const part = await serveMediaFile(file, "bytes=2-5");
    expect(part?.status).toBe(206);
    expect(part?.headers.get("content-range")).toBe(`bytes 2-5/${GIF.byteLength}`);
    expect(Buffer.from(await part!.arrayBuffer()).equals(GIF.subarray(2, 6))).toBe(true);

    expect((await serveMediaFile(file, "bytes=9999-"))?.status).toBe(416);
  });

  it("refuses anything that isn't media, whatever its name", async () => {
    expect(await serveMediaFile(path.join(folder, "secret.png"), null)).toBeNull();
    expect(await serveMediaFile(path.join(folder, "gone.png"), null)).toBeNull();
    expect(await serveMediaFile(folder, null)).toBeNull();
  });
});
