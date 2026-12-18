import type { TwigPart } from "@hanoki/ui/components/row";

export interface TwigPiece {
  column: number;
  part: TwigPart;
}

export interface Twig {
  /** Pieces to draw in each row, by row id. */
  pieces: Map<string, TwigPiece[]>;
  /** The row the twig ends on: the open item, or the closed folder that hides it. */
  endId: string | null;
}

/**
 * The library's twig (DECISIONS.md, Library tree and The open item): the path from the top of the
 * tree to the open item. Grey all the way, stepping down through each folder and curving into the
 * next row, the item last. A closed folder on the way ends the path there.
 *
 * `rowIds` are the visible rows in order; `parentOf` walks up from the open item (null at the top).
 */
export function getTwig(
  rowIds: readonly string[],
  openId: string | null,
  parentOf: (id: string) => string | null,
): Twig {
  const pieces = new Map<string, TwigPiece[]>();
  const index = new Map(rowIds.map((id, position) => [id, position]));

  const chain: string[] = [];
  for (let id = openId; id; id = parentOf(id)) chain.unshift(id);
  const firstShown = chain.findIndex((id) => index.has(id));
  if (firstShown < 0) return { pieces, endId: null };
  let end = firstShown;
  while (end + 1 < chain.length && index.has(chain[end + 1])) end++;
  const path = chain.slice(firstShown, end + 1);

  const add = (id: string, piece: TwigPiece) => pieces.set(id, [...(pieces.get(id) ?? []), piece]);
  const last = path.length - 1;
  for (let column = 0; column < last; column++) {
    const from = index.get(path[column])!;
    const to = index.get(path[column + 1])!;
    add(path[column], { column, part: "start" });
    for (let row = from + 1; row < to; row++) {
      add(rowIds[row], { column, part: "through" });
    }
    add(path[column + 1], { column, part: "curve" });
  }

  return { pieces, endId: path[last] };
}
