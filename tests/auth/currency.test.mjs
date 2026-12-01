import { formatStoredMoney } from "../../lib/currency.ts";
import { workspaceMoneyTotals } from "../../lib/workspace-money.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { currencyForCountry, formatMoney } from "../../lib/currency.ts";

test("defaults South Africa to ZAR and other countries to USD", () => {
  assert.equal(currencyForCountry("ZA"), "ZAR");
  assert.equal(currencyForCountry("SA"), "ZAR");
  assert.equal(currencyForCountry("US"), "USD");
  assert.equal(currencyForCountry(null), "USD");
});

test("formats the stored amount without exchange-rate conversion", () => {
  assert.equal(formatMoney(100_000, "ZAR"), "R1,000");
  assert.equal(formatMoney(100_000, "USD"), "1,000$");
});

test("uses the saved denomination and never converts or relabels a USD price on /za", () => {
  assert.equal(formatStoredMoney(1_100_000, "ZAR", "ZAR"), "R11,000");
  assert.equal(formatStoredMoney(1_100_025, "USD", "ZAR"), "USD 11,000.25");
  assert.equal(formatStoredMoney(1_100_025, "ZAR", "USD"), "ZAR 11,000.25");
  assert.equal(formatStoredMoney(1_100_025, undefined, "ZAR"), "11,000.25");
});

test("keeps ZAR, USD, and legacy unlabelled amounts in separate subtotals", () => {
  assert.deepEqual(
    workspaceMoneyTotals([
      { currency: "ZAR", amountMinor: 120, budgetMinor: 200 },
      { currency: "USD", amountMinor: 90 },
      { currency: "ZAR", amountMinor: 80, budgetMinor: 100 },
      { amountMinor: 55 },
    ]),
    [
      { currency: "ZAR", committed: 200, planned: 300 },
      { currency: "USD", committed: 90, planned: 0 },
      { currency: undefined, committed: 55, planned: 0 },
    ],
  );
});
