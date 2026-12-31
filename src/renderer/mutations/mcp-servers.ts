import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { MarketplaceSource } from "@shared/marketplace/catalog";
import { marketplaceApi } from "@/api/marketplace";
import { mcpServersApi } from "@/api/mcp-servers";
import { queryKeys } from "@/queries/keys";

function useMcpServerMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.mcpServers.list() }),
  });
}

export function useAddMcpServer() {
  return useMcpServerMutation((url: string) => mcpServersApi.add(url));
}

export function useAddMarketplaceServer() {
  return useMcpServerMutation((source: MarketplaceSource) => marketplaceApi.addServer(source));
}

export function useSignInToMcpServer() {
  return useMcpServerMutation((id: string) => mcpServersApi.signIn(id));
}

export function useRefreshMcpServer() {
  return useMcpServerMutation((id: string) => mcpServersApi.refresh(id));
}

export function useRenameMcpServer() {
  return useMcpServerMutation(({ id, name }: { id: string; name: string }) =>
    mcpServersApi.rename(id, name),
  );
}

export function useDeleteMcpServer() {
  return useMcpServerMutation((id: string) => mcpServersApi.delete(id));
}
