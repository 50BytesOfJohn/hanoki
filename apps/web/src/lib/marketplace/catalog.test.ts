import { existsSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { plugins } from "./plugins";

const file = (path: string) => existsSync(new URL(`../../../public${path}`, import.meta.url));

describe("marketplace plugins", () => {
  it("have unique ids that work as slugs", () => {
    const ids = plugins.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id))).toEqual([]);
  });

  it.each(plugins)("$id is complete", ({ icon, images = [], links, categories, components }) => {
    for (const path of [icon, ...images.map(({ src }) => src)]) {
      expect(file(path), path).toBe(true);
    }
    for (const link of [...Object.values(links), ...components.map(({ url }) => url)]) {
      expect(new URL(link).protocol).toBe("https:");
    }
    expect(categories.length).toBeGreaterThan(0);
    expect(components.length).toBeGreaterThan(0);
    expect(new Set(components.map(({ id }) => id)).size).toBe(components.length);
  });
});
