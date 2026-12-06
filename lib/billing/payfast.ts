if (process.env.NODE_ENV !== "test") {
  await import("server-only");
}

import { createHash, randomUUID } from "node:crypto";

export type BillableAccount = "Couple" | "Vendor" | "Venue";

export function payFastConfig() {
  // Sandbox is the only supported mode in this implementation.
  return {
    merchantId: process.env.PAYFAST_SANDBOX_MERCHANT_ID?.trim() ?? "",
    merchantKey: process.env.PAYFAST_SANDBOX_MERCHANT_KEY?.trim() ?? "",
    passphrase: process.env.PAYFAST_SANDBOX_PASSPHRASE ?? "",
    // Use the same deployment-specific canonical URL as the rest of the app.
    appUrl: process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? "",
    baseUrl: "https://sandbox.payfast.co.za/eng/process",
  };
}

export function monthlyPlanFor(accountType: BillableAccount) {
  const raw = process.env[`PAYFAST_${accountType.toUpperCase()}_MONTHLY_ZAR_AMOUNT`];
  const zarAmount = Number(raw);
  if (!Number.isFinite(zarAmount) || zarAmount < 5 || zarAmount > 100000) return null;
  return {
    usdMonthlyPrice: accountType === "Couple" ? null : "10.00",
    zarAmount: zarAmount.toFixed(2),
    currency: "ZAR" as const,
    interval: "monthly" as const,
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
    timestamp: now.toISOString(),
    version: "v1",
    passphrase,
  };
  const signatureInput = Object.entries(fields)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${encodeURIComponent(value.trim()).replace(/%20/g, "+")}`)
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
