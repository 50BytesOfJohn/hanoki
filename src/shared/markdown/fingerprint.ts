import type { Root } from "mdast";

/** Left out when comparing two syntax trees: where things are, and how loosely a list is spaced. */
const IGNORED_TREE_KEYS = new Set(["position", "spread", "data"]);

/** Equal for Markdown that means the same, however it is written. */
export function fingerprint(tree: Root["children"]): string {
  return JSON.stringify(tree, (key, value: unknown) =>
    IGNORED_TREE_KEYS.has(key) ? undefined : value,
  );
}
