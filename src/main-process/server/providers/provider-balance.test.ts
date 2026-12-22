import { describe, expect, it } from "vitest";
import {
  ProviderHttpError,
  sdkProviderRegistry,
  type ProviderRequestSpec,
} from "./sdk-provider-registry";

/** Answers each URL with its body, or throws the status given instead. */
function respondWith(answers: Record<string, unknown>) {
  return async ({ url }: ProviderRequestSpec) => {
    const answer = answers[url];
    if (typeof answer === "number") throw new ProviderHttpError("failed", answer);
    if (answer === undefined) throw new Error(`Unexpected request to ${url}`);
    return answer;
  };
}

describe("OpenRouter balance", () => {
  const creditsUrl = "https://openrouter.ai/api/v1/credits";
  const keyUrl = "https://openrouter.ai/api/v1/key";
  const credits = { data: { total_credits: 100.5, total_usage: 25.75 } };
  const uncapped = { data: { limit: null, limit_remaining: null, usage: 3 } };
  const capped = { data: { limit: 10, limit_remaining: 7, usage: 3 } };
  const fetchBalance = (creditsAnswer: unknown, keyAnswer: unknown) =>
    sdkProviderRegistry.openrouter.fetchBalance(
      "key",
      respondWith({ [creditsUrl]: creditsAnswer, [keyUrl]: keyAnswer }),
    );

  it("is the account's credit, or the key's cap when that is lower", async () => {
    expect(await fetchBalance(credits, uncapped)).toEqual({
      balance: 74.75,
      currency: "USD",
      spent: 25.75,
    });
    expect(await fetchBalance(credits, capped)).toEqual({ balance: 7, currency: "USD", spent: 3 });
  });

  it("falls back to the cap only when the key may not read the credits", async () => {
    expect(await fetchBalance(403, capped)).toMatchObject({ balance: 7 });
    expect(await fetchBalance(403, uncapped)).toBeNull();
    await expect(fetchBalance(500, capped)).rejects.toThrow();
  });
});

describe("DeepSeek balance", () => {
  const fetchBalance = (...balances: [currency: string, total: string][]) =>
    sdkProviderRegistry.deepseek.fetchBalance(
      "key",
      respondWith({
        "https://api.deepseek.com/user/balance": {
          is_available: true,
          balance_infos: balances.map(([currency, total_balance]) => ({ currency, total_balance })),
        },
      }),
    );

  it("reads the decimal string and keeps the account's currency", async () => {
    expect(await fetchBalance(["CNY", "110.00"])).toEqual({
      balance: 110,
      currency: "CNY",
      spent: null,
    });
  });

  it("prefers USD unless only the other currency has money", async () => {
    expect(await fetchBalance(["CNY", "5.00"], ["USD", "2.00"])).toMatchObject({ currency: "USD" });
    expect(await fetchBalance(["USD", "0.00"], ["CNY", "5.00"])).toMatchObject({ currency: "CNY" });
    expect(await fetchBalance(["CNY", "0.00"], ["USD", "0.00"])).toMatchObject({ balance: 0 });
  });

  it("rejects a response without a balance", async () => {
    await expect(fetchBalance()).rejects.toThrow();
  });
});

describe("Outrun balance", () => {
  it("reads the account's credit", async () => {
    const fetchJson = respondWith({
      "https://api.outrun.to/v1/account": { currency: "USD", credit: 12.34 },
    });
    expect(await sdkProviderRegistry.outrun.fetchBalance("key", fetchJson)).toEqual({
      balance: 12.34,
      currency: "USD",
      spent: null,
    });
  });
});
