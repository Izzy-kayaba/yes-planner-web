// Purpose: implements lib/currency.ts for the Yes Planner web application.
export type SupportedCurrency = "USD" | "ZAR";

export const defaultCurrency: SupportedCurrency = "USD";

export function currencyForCountry(country: string | null | undefined): SupportedCurrency {
  return country?.trim().toUpperCase() === "ZA" || country?.trim().toUpperCase() === "SA"
    ? "ZAR"
    : defaultCurrency;
}

export function formatMoneyNumber(amountMinor: number) {
  const hasCents = Math.abs(amountMinor % 100) !== 0;
  const amount = (amountMinor / 100).toLocaleString("en-US", {
    maximumFractionDigits: hasCents ? 2 : 0,
    minimumFractionDigits: hasCents ? 2 : 0,
  });
  return amount;
}

export function formatMoney(amountMinor: number, currency: SupportedCurrency) {
  const amount = formatMoneyNumber(amountMinor);
  return currency === "ZAR" ? `R${amount}` : `${amount}$`;
}

export function supportedCurrency(value: unknown): SupportedCurrency | undefined {
  return value === "USD" || value === "ZAR" ? value : undefined;
}

/** A viewer can change the presentation, never the denomination or the amount. */
export function formatStoredMoney(
  amountMinor: number,
  stored: SupportedCurrency | undefined,
  regional: SupportedCurrency,
) {
  const amount = formatMoneyNumber(amountMinor);
  if (!stored) return amount;
  if (stored !== regional) return `${stored} ${amount}`;
  return stored === "ZAR" ? `R${amount}` : `USD ${amount}`;
}

export function currencyLabel(currency: SupportedCurrency) {
  return currency === "ZAR" ? "South African Rand (ZAR)" : "US Dollar (USD)";
}
