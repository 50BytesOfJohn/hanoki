import { queryOptions } from "@tanstack/react-query";
import { mcpServersApi } from "@/api/mcp-servers";
import { queryKeys } from "./keys";

export const listMcpServersQueryOptions = queryOptions({
  queryKey: queryKeys.mcpServers.list(),
  queryFn: () => mcpServersApi.list(),
  staleTime: Number.POSITIVE_INFINITY,
});
