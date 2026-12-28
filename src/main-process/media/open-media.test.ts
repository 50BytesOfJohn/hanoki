import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

import { openMedia, showMediaInFolder } from "./open-media";

const shell = vi.hoisted(() => ({
  openPath: vi.fn(async () => ""),
  showItemInFolder: vi.fn(),
}));
vi.mock("electron", () => ({ shell }));

let folder: string;
beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "hanoki-open-"));
  await writeFile(path.join(folder, "film.mp4"), "");
  await writeFile(path.join(folder, "run.command"), "");
});
afterAll(() => rm(folder, { recursive: true, force: true }));
beforeEach(() => vi.clearAllMocks());

it("opens a video in its app, and shows it in its folder when asked", async () => {
  const film = path.join(folder, "film.mp4");
  await openMedia(film);
  expect(shell.openPath).toHaveBeenCalledWith(film);
  expect(shell.showItemInFolder).not.toHaveBeenCalled();

  await showMediaInFolder(film);
  expect(shell.showItemInFolder).toHaveBeenCalledWith(film);
});

it("never opens a file that could run", async () => {
  const script = path.join(folder, "run.command");
  await openMedia(script);
  expect(shell.openPath).not.toHaveBeenCalled();
  expect(shell.showItemInFolder).toHaveBeenCalledWith(script);
});

it("says when a file is gone", async () => {
  const gone = path.join(folder, "gone.mp4");
  await expect(openMedia(gone)).rejects.toThrow("moved or deleted");
  await expect(showMediaInFolder(gone)).rejects.toThrow("moved or deleted");
  expect(shell.showItemInFolder).not.toHaveBeenCalled();
});
