import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { toLocalMediaUrl } from "@shared/chat/media";
import { resolveMedia, type MediaDeps } from "./resolve-media";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==",
  "base64",
);
const SVG = `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"/>`;

let folder: string;
let server: Server;
let site: string;
const store = vi.fn<MediaDeps["store"]>(async (name) => `stored:${name}`);
const convertImage = vi.fn<MediaDeps["convertImage"]>(async () => null);

const resolve = (sources: string[], allowFiles = true) =>
  resolveMedia(sources, { store, convertImage }, { allowFiles });

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "hanoki-media-"));
  await mkdir(path.join(folder, "album"));
  // Its name lies: what counts is the content.
  await writeFile(path.join(folder, "photo.txt"), PNG);
  await writeFile(path.join(folder, "logo.svg"), SVG);
  await writeFile(path.join(folder, "notes.md"), "# Notes");

  server = createServer((request, response) => {
    const answers: Record<string, [type: string, body: string | Buffer]> = {
      "/photo": ["application/octet-stream", PNG],
      "/page": ["text/html; charset=utf-8", "<html></html>"],
      "/a%20plan.pdf": ["application/pdf", "%PDF-1.7"],
    };
    const answer = answers[request.url ?? ""];
    if (!answer) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": answer[0] }).end(answer[1]);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  site = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.close();
  await rm(folder, { recursive: true, force: true });
});

beforeEach(() => vi.clearAllMocks());

describe("files", () => {
  it("keeps a copy of a picture, told by its content, with its size", async () => {
    const photo = path.join(folder, "photo.txt");
    const { items, failed } = await resolve([photo]);
    expect(failed).toEqual([]);
    expect(items).toEqual([
      {
        kind: "image",
        source: photo,
        name: "photo.txt",
        mediaType: "image/png",
        bytes: PNG.byteLength,
        url: "stored:photo.txt",
        width: 3,
        height: 2,
      },
    ]);
  });

  it("draws an SVG from where it is", async () => {
    const logo = path.join(folder, "logo.svg");
    const { items } = await resolve([logo]);
    expect(items[0]).toMatchObject({ kind: "image", url: toLocalMediaUrl(logo), width: 40 });
    expect(store).not.toHaveBeenCalled();
  });

  it("gives any other file as a name", async () => {
    const { items } = await resolve([path.join(folder, "notes.md")]);
    expect(items[0]).toMatchObject({ kind: "file", name: "notes.md", bytes: 7 });
    expect(items[0]?.url).toBeUndefined();
  });

  it("takes file links, and shows a file given twice once", async () => {
    const photo = path.join(folder, "photo.txt");
    const { items } = await resolve([pathToFileURL(photo).href, photo, ` ${photo} `]);
    expect(new Set(items.map(({ source }) => source))).toEqual(new Set([photo]));
  });

  it("says what is wrong with each one, and still shows the rest in order", async () => {
    const good = [path.join(folder, "notes.md"), path.join(folder, "photo.txt")];
    const { items, failed } = await resolve([
      good[0]!,
      path.join(folder, "gone.png"),
      path.join(folder, "album"),
      "photo.png",
      good[1]!,
    ]);
    expect(items.map(({ source }) => source)).toEqual(good);
    expect(failed.map(({ error }) => error)).toEqual([
      "There is no file at this path.",
      "This is a folder. Give the files in it.",
      "Give a full path, starting with / or ~, or a web link.",
    ]);
  });

  it("stay out of reach while files are off", async () => {
    const { items, failed } = await resolve([path.join(folder, "photo.txt")], false);
    expect(items).toEqual([]);
    expect(failed[0]?.error).toContain("Files are turned off");
    expect(store).not.toHaveBeenCalled();
  });
});

describe("web links", () => {
  it("keeps a copy of a picture, whatever type the site says", async () => {
    const { items } = await resolve([`${site}/photo`], false);
    expect(items[0]).toMatchObject({
      kind: "image",
      name: "photo",
      mediaType: "image/png",
      url: "stored:photo",
      width: 3,
      height: 2,
    });
    expect(Buffer.from(store.mock.calls[0]![1]).equals(PNG)).toBe(true);
  });

  it("tells pages and files apart, and reports what the site refused", async () => {
    const { items, failed } = await resolve([
      `${site}/page`,
      `${site}/a%20plan.pdf`,
      `${site}/gone.png`,
    ]);
    expect(items.map(({ kind, name }) => [kind, name])).toEqual([
      ["page", "page"],
      ["file", "a plan.pdf"],
    ]);
    expect(failed).toEqual([{ source: `${site}/gone.png`, error: "The site answered with 404." }]);
  });
});

it("stops when the reply is stopped", async () => {
  await expect(
    resolveMedia(
      [`${site}/photo`],
      { store, convertImage },
      { allowFiles: true, abortSignal: AbortSignal.abort() },
    ),
  ).rejects.toThrow();
});
