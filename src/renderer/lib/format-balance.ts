import type { ProviderBalance } from "@shared/ipc";

/** Whole cents, for places that show the balance at a glance. */
export function formatBalance({ balance, currency }: ProviderBalance): string {
  // A few tenths of a cent would read as an empty account.
  if (balance > 0 && balance < 0.01) {
    return `<${formatAmount(0.01, currency, 2)}`;
  }
  return formatAmount(balance, currency, 2);
}

/** Cents are too coarse for a key topped up with a dollar, so small amounts keep four places. */
export function formatPreciseAmount(amount: number, currency: string): string {
  return formatAmount(amount, currency, Math.abs(amount) < 10 ? 4 : 2);
}

function formatAmount(amount: number, currency: string, maximumFractionDigits: number): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits,
  }).format(amount);
}
