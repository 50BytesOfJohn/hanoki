import { GITHUB, VERSION } from "#/lib/seo";

/** One published version and the size of each of its files, in bytes. */
export type Release = {
  version: string;
  /** ISO date, e.g. `2026-12-22`. */
  date: string;
  sizes: Partial<Record<PackageId, number>>;
};

export const packages = [
  { id: "dmg", system: "mac", name: "Mac", detail: "Apple silicon, .dmg" },
  { id: "zip", system: "mac", name: "Mac", detail: "Apple silicon, .zip" },
  { id: "deb", system: "linux", name: "Debian and Ubuntu", detail: "x64, .deb" },
  { id: "rpm", system: "linux", name: "Fedora and openSUSE", detail: "x64, .rpm" },
] as const;

export type PackageId = (typeof packages)[number]["id"];

/** What the release workflow calls each file. */
const fileName = (id: PackageId, version: string) =>
  id === "dmg" || id === "zip"
    ? `hanoki-macos-arm64-${version}.${id}`
    : `hanoki-linux-${version}.${id}`;

export const fileUrl = (id: PackageId, version: string) =>
  `${GITHUB}/releases/download/v${version}/${fileName(id, version)}`;

/** Newest first. The pages are built with this list, and `/api/releases` adds what came out since. */
export const knownReleases: Release[] = [
  {
    version: VERSION,
    date: "2026-12-22",
    sizes: { dmg: 130217730, zip: 128577301, deb: 97886936, rpm: 106801677 },
  },
  {
    version: "0.0.46",
    date: "2026-12-11",
    sizes: { dmg: 133911990, zip: 131181120, deb: 97559860, rpm: 106527429 },
  },
  {
    version: "0.0.45",
    date: "2026-11-27",
    sizes: { dmg: 133902424, zip: 131173369, deb: 97549716, rpm: 106521417 },
  },
  {
    version: "0.0.44",
    date: "2026-11-26",
    sizes: { dmg: 133911829, zip: 131172598, deb: 97548340, rpm: 106520177 },
  },
  {
    version: "0.0.43",
    date: "2026-11-24",
    sizes: { dmg: 133902895, zip: 131165953, deb: 97547492, rpm: 106516277 },
  },
  {
    version: "0.0.42",
    date: "2026-11-03",
    sizes: { dmg: 133808343, zip: 131067440, deb: 97392012, rpm: 106375413 },
  },
];

type GithubRelease = {
  tag_name: string;
  published_at: string | null;
  draft: boolean;
  prerelease: boolean;
  assets: Array<{ name: string; size: number }>;
};

/** Keeps the finished releases that have at least one file we can offer. */
export function readReleases(list: GithubRelease[]): Release[] {
  return list.flatMap(({ tag_name, published_at, draft, prerelease, assets }) => {
    if (draft || prerelease || !published_at) return [];
    const version = tag_name.replace(/^v/, "");
    const sizes: Release["sizes"] = {};
    for (const { id } of packages) {
      const asset = assets.find(({ name }) => name === fileName(id, version));
      if (asset) sizes[id] = asset.size;
    }
    return Object.keys(sizes).length ? [{ version, date: published_at.slice(0, 10), sizes }] : [];
  });
}
