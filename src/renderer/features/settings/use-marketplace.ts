import { useQuery } from "@tanstack/react-query";
import type { McpServerInfo } from "@shared/ipc";
import type { MarketplaceComponent } from "@shared/marketplace/catalog";

import { marketplaceQueryOptions, savedMarketplaceQueryOptions } from "@/queries/marketplace";

/** The saved catalog at once, then the current one. Only the marketplace's own pages go online. */
export function useMarketplace({ isOnline }: { isOnline: boolean }) {
  const saved = useQuery(savedMarketplaceQueryOptions);
  const current = useQuery({ ...marketplaceQueryOptions, enabled: isOnline });
  return {
    catalog: current.data ?? saved.data ?? null,
    error: current.error,
    isFetching: current.isFetching,
    retry: () => void current.refetch(),
  };
}

/** The server a component was added as, also when someone typed the same address themselves. */
export function findAddedServer(
  servers: readonly McpServerInfo[],
  pluginId: string,
  component: MarketplaceComponent,
): McpServerInfo | undefined {
  return (
    servers.find(
      ({ marketplace }) =>
        marketplace?.pluginId === pluginId && marketplace.componentId === component.id,
    ) ?? servers.find(({ url }) => url === component.url)
  );
}
