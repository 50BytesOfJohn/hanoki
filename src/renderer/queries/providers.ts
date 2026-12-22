import { queryOptions } from "@tanstack/react-query";
import { providerApi } from "@/api/providers";
import { queryClient } from "@/lib/query-client";
import { queryKeys } from "./keys";

export const listProvidersQueryOptions = queryOptions({
  queryKey: queryKeys.providers.list(),
  queryFn: () => providerApi.list(),
  staleTime: Number.POSITIVE_INFINITY,
});

export function listProviderModelsQueryOptions(providerId: string) {
  return queryOptions({
    queryKey: queryKeys.providers.models(providerId),
    queryFn: () => providerApi.listModels(providerId),
  });
}

export function providerBalanceQueryOptions(providerId: string) {
  return queryOptions({
    queryKey: queryKeys.providers.balance(providerId),
    queryFn: () => providerApi.getBalance(providerId),
    // Null means the provider or key has no balance to show; don't ask again until the key changes.
    staleTime: (query) => (query.state.data === null ? Number.POSITIVE_INFINITY : 30_000),
    // Replies refresh it (`scheduleBalanceRefresh`); these catch top-ups and spending elsewhere.
    // The interval runs only while something shows the balance and the window is visible.
    refetchOnWindowFocus: true,
    refetchInterval: (query) => (query.state.data ? 5 * 60_000 : false),
    retry: false,
  });
}

/** Providers take a moment to charge a finished request. */
const BALANCE_SETTLE_MS = 4_000;
let balanceRefreshTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Call when a model request was charged. Requests that end close together share one refresh, and
 * only balances on screen are fetched; the others refresh when they are next shown.
 */
export function scheduleBalanceRefresh() {
  clearTimeout(balanceRefreshTimer);
  balanceRefreshTimer = setTimeout(() => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.providers.balances(),
      predicate: (query) => query.state.data !== null,
    });
  }, BALANCE_SETTLE_MS);
}
