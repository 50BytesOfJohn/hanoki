import { useDebouncedValue } from "@tanstack/react-pacer";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { TextSearchItemType, TextSearchMatch } from "@shared/ipc";

import { chatTreeApi } from "@/api/chat-tree";
import { queryKeys } from "@/queries/keys";

/** One letter starts a word in nearly everything. */
export const MIN_TEXT_QUERY_LENGTH = 2;
const TYPING_PAUSE_MS = 100;
const NO_MATCHES: TextSearchMatch[] = [];

/** Chats and notes with `query` in their text. While it looks, the matches before stay. */
export function useTextMatches(
  workspaceId: string | null,
  query: string,
  type: TextSearchItemType | null,
  enabled: boolean,
): { matches: TextSearchMatch[]; isReady: boolean; error: Error | null } {
  const [settledQuery] = useDebouncedValue(query, { wait: TYPING_PAUSE_MS });
  const isLongEnough = query.length >= MIN_TEXT_QUERY_LENGTH;
  const { data, isFetching, error } = useQuery({
    queryKey: queryKeys.chatTree.text(workspaceId ?? "", settledQuery, type),
    queryFn: () => chatTreeApi.searchText(workspaceId ?? "", settledQuery, type),
    enabled: enabled && workspaceId !== null && settledQuery.length >= MIN_TEXT_QUERY_LENGTH,
    placeholderData: keepPreviousData,
    // Messages and notes change without telling this query.
    staleTime: 0,
    gcTime: 0,
  });
  if (!enabled || !isLongEnough) return { matches: NO_MATCHES, isReady: true, error: null };
  return {
    matches: data ?? NO_MATCHES,
    isReady: settledQuery === query && !isFetching,
    error,
  };
}
