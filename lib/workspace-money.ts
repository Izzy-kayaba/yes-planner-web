import { supportedCurrency, type SupportedCurrency } from "./currency.ts";

export type MoneySubtotal = {
  currency?: SupportedCurrency;
  committed: number;
  planned: number;
};

export type WorkspaceMoneySummary = {
  totals: MoneySubtotal[];
  goal?: { amountMinor: number; currency: SupportedCurrency };
};

// Never add amounts across currencies. Untagged legacy records form their own group.
export function workspaceMoneyTotals(
  records: ReadonlyArray<{
    currency?: SupportedCurrency;
    amountMinor: number;
    budgetMinor?: number;
  }>,
): MoneySubtotal[] {
  const totals = new Map<SupportedCurrency | undefined, MoneySubtotal>();
  for (const item of records) {
    const key = supportedCurrency(item.currency);
    const total = totals.get(key) ?? { currency: key, committed: 0, planned: 0 };
    total.committed += item.amountMinor;
    total.planned += item.budgetMinor ?? 0;
    totals.set(key, total);
  }
  return [...totals.values()];
}
