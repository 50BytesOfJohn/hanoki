import { queryOptions } from "@tanstack/react-query";
import { marketplaceApi } from "@/api/marketplace";
import { queryKeys } from "./keys";

/** The copy on this computer: shown at once, and all there is when offline. */
export const savedMarketplaceQueryOptions = queryOptions({
  queryKey: queryKeys.marketplace.saved(),
  queryFn: () => marketplaceApi.getSavedCatalog(),
  staleTime: Number.POSITIVE_INFINITY,
  networkMode: "always",
});

/** The current catalog. The main process answers from its saved copy while that is recent. */
export const marketplaceQueryOptions = queryOptions({
  queryKey: queryKeys.marketplace.catalog(),
  queryFn: async ({ client }) => {
    const catalog = await marketplaceApi.getCatalog();
    client.setQueryData(savedMarketplaceQueryOptions.queryKey, catalog);
    return catalog;
  },
  staleTime: 1000 * 60 * 60,
  // Offline, this has to fail and say so, not wait in silence.
  networkMode: "always",
});
