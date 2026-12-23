if (process.env.NODE_ENV !== "test") {
  await import("server-only");
}

import { createHash, randomUUID } from "node:crypto";

export type BillableAccount = "Couple" | "Vendor" | "Venue";
export type BillingCurrency = "USD" | "ZAR";
export type PayFastMode = "sandbox" | "live";
// Yes Planner is not currently VAT-registered. New mandates must not charge VAT.
export const SOUTH_AFRICAN_VAT_RATE = 0;

const USD_MONTHLY_PRICES: Record<BillableAccount, string> = {
  Couple: "5.00",
  Vendor: "15.00",
  Venue: "20.00",
};

const USD_ZAR_RATE_URL = "https://api.frankfurter.dev/v2/rate/usd/zar";
const MAX_RATE_AGE_DAYS = 7;

export function payFastConfig() {
  const mode: PayFastMode = process.env.PAYFAST_MODE?.trim().toLowerCase() === "live"
    ? "live"
    : "sandbox";
  const sandbox = mode === "sandbox";
  return {
    mode,
    merchantId: (sandbox ? process.env.PAYFAST_SANDBOX_MERCHANT_ID : process.env.PAYFAST_LIVE_MERCHANT_ID)?.trim() ?? "",
    merchantKey: (sandbox ? process.env.PAYFAST_SANDBOX_MERCHANT_KEY : process.env.PAYFAST_LIVE_MERCHANT_KEY)?.trim() ?? "",
    passphrase: sandbox ? process.env.PAYFAST_SANDBOX_PASSPHRASE ?? "" : process.env.PAYFAST_LIVE_PASSPHRASE ?? "",
    // Use the same deployment-specific canonical URL as the rest of the app.
    appUrl: process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? "",
    baseUrl: sandbox ? "https://sandbox.payfast.co.za/eng/process" : "https://www.payfast.co.za/eng/process",
    validationUrl: sandbox ? "https://sandbox.payfast.co.za/eng/query/validate" : "https://www.payfast.co.za/eng/query/validate",
    apiBaseUrl: sandbox ? "https://api.payfast.co.za" : "https://api.payfast.co.za",
    provider: sandbox ? "payfast-sandbox" : "payfast-live",
  };
}

export function monthlyPlanFor(accountType: BillableAccount) {
  return {
    usdMonthlyPrice: USD_MONTHLY_PRICES[accountType],
    currency: "USD" as const,
    interval: "monthly" as const,
  };
}

export function displayedPlanFor(accountType: BillableAccount, _currency?: BillingCurrency) {
  return { amount: USD_MONTHLY_PRICES[accountType], currency: "USD" as const };
}

export type UsdZarQuote = {
  rate: number;
  rateDate: string;
  source: "Frankfurter reference rate";
};

export function payFastModeAllowed(mode: PayFastMode, deploymentEnvironment = process.env.VERCEL_ENV) {
  return mode === "sandbox" || deploymentEnvironment === "production";
}

export async function getUsdZarQuote(fetcher: typeof fetch = fetch): Promise<UsdZarQuote> {
  const response = await fetcher(USD_ZAR_RATE_URL, {
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error("Exchange rate is unavailable.");
  const data = await response.json() as { rate?: unknown; date?: unknown; base?: unknown; quote?: unknown };
  const rateDate = typeof data.date === "string" ? data.date : "";
  const rate = typeof data.rate === "number" ? data.rate : Number.NaN;
  const parsedDate = new Date(`${rateDate}T00:00:00.000Z`);
  const ageDays = (Date.now() - parsedDate.getTime()) / (24 * 60 * 60 * 1000);
  if (
    data.base !== "USD" || data.quote !== "ZAR" || !Number.isFinite(rate) || rate <= 0 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(rateDate) || !Number.isFinite(ageDays) || ageDays < -1 || ageDays > MAX_RATE_AGE_DAYS
  ) {
    throw new Error("Exchange rate is unavailable.");
  }
  return { rate, rateDate, source: "Frankfurter reference rate" };
}

export function zarMonthlyAmountFromUsd(usdAmount: string, rate: number) {
  const usd = Number(usdAmount);
  if (!Number.isFinite(usd) || usd <= 0 || !Number.isFinite(rate) || rate <= 0) {
    throw new Error("A valid plan price and exchange rate are required.");
  }
  return (Math.round(usd * rate * 100) / 100).toFixed(2);
}

export function subscriptionTaxForCountry(countryCode: string, netZarAmount: string) {
  const vatRate = countryCode.trim().toUpperCase() === "ZA" ? SOUTH_AFRICAN_VAT_RATE : 0;
  const netMinor = Math.round(Number(netZarAmount) * 100);
  if (!Number.isSafeInteger(netMinor) || netMinor <= 0) {
    throw new Error("A valid rand subscription amount is required.");
  }
  const vatMinor = Math.round(netMinor * vatRate);
  return {
    vatRate,
    netAmount: (netMinor / 100).toFixed(2),
    vatAmount: (vatMinor / 100).toFixed(2),
    grossAmount: ((netMinor + vatMinor) / 100).toFixed(2),
  };
}

export function addOneMonth(date: Date) {
  const next = new Date(date);
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next;
}

export function createPaymentId() {
  return randomUUID();
}

export function payFastSignature(fields: Record<string, string>, passphrase: string) {
  const encoded = Object.entries(fields)
    .filter(([key]) => key !== "signature")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${encodeURIComponent(value.trim()).replace(/%20/g, "+")}`)
    .join("&");
  const withPassphrase = passphrase
    ? `${encoded}&passphrase=${encodeURIComponent(passphrase.trim()).replace(/%20/g, "+")}`
    : encoded;
  return createHash("md5").update(withPassphrase).digest("hex");
}

// The custom checkout form and ITN use field order; the REST API uses sorted headers.
export function payFastOrderedSignature(fields: Record<string, string>, passphrase: string, includeEmpty = false) {
  const encode = (value: string) => encodeURIComponent(value.trim())
    .replace(/[!'()*~]/g, (char) => "%" + char.charCodeAt(0).toString(16).toUpperCase())
    .replace(/%20/g, "+");
  const parts = Object.entries(fields)
    .filter(([key, value]) => key !== "signature" && (includeEmpty || value.trim() !== ""))
    .map(([key, value]) => `${key}=${encode(value)}`);
  if (passphrase) parts.push(`passphrase=${encode(passphrase)}`);
  return createHash("md5").update(parts.join("&")).digest("hex");
}

export function payFastApiHeaders(passphrase: string, merchantId: string, now = new Date()) {
  const fields = {
    "merchant-id": merchantId,
    // PayFast defaults an offset-free timestamp to SAST (UTC+2); fractional seconds/Z are rejected.
    timestamp: new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString().slice(0, 19),
    version: "v1",
    passphrase,
  };
  const signatureInput = Object.entries(fields)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${encodeURIComponent(value.trim()).replace(/[!'()*~]/g, (char) => "%" + char.charCodeAt(0).toString(16).toUpperCase()).replace(/%20/g, "+")}`)
    .join("&");
  const signature = createHash("md5").update(signatureInput).digest("hex");
  return {
    "merchant-id": merchantId,
    timestamp: fields.timestamp,
    version: fields.version,
    signature,
  };
}

export function safeString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
