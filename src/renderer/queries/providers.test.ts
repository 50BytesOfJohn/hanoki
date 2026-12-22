import { QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { getBalance } = vi.hoisted(() => ({ getBalance: vi.fn() }));
vi.mock("@/api/providers", () => ({ providerApi: { getBalance } }));

const { queryClient } = await import("@/lib/query-client");
const { providerBalanceQueryOptions, scheduleBalanceRefresh } = await import("./providers");

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  queryClient.clear();
  getBalance.mockReset();
  vi.useRealTimers();
});

async function show(providerId: string) {
  const unsubscribe = new QueryObserver(
    queryClient,
    providerBalanceQueryOptions(providerId),
  ).subscribe(() => {});
  await vi.advanceTimersByTimeAsync(0);
  return unsubscribe;
}

it("refreshes a shown balance once after a burst of charged requests", async () => {
  getBalance.mockResolvedValue({ balance: 5, currency: "USD", spent: null });
  const hide = await show("prepaid");
  expect(getBalance).toHaveBeenCalledTimes(1);

  scheduleBalanceRefresh();
  await vi.advanceTimersByTimeAsync(1_000);
  scheduleBalanceRefresh();
  await vi.advanceTimersByTimeAsync(3_500);
  expect(getBalance).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(getBalance).toHaveBeenCalledTimes(2);

  hide();
  scheduleBalanceRefresh();
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  expect(getBalance).toHaveBeenCalledTimes(2);
});

it("asks a provider without a balance only once", async () => {
  getBalance.mockResolvedValue(null);
  const hide = await show("postpaid");
  scheduleBalanceRefresh();
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  hide();
  (await show("postpaid"))();
  expect(getBalance).toHaveBeenCalledTimes(1);
});
