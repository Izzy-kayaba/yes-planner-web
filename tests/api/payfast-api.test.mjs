import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

process.env.NODE_ENV = "test";
const {
  displayedPlanFor,
  getUsdZarQuote,
  monthlyPlanFor,
  payFastApiHeaders,
  payFastConfig,
  zarMonthlyAmountFromUsd,
} = await import("../../lib/billing/payfast.ts");

test("USD plan prices are shown consistently regardless of account display preference", () => {
  assert.equal(monthlyPlanFor("Couple").currency, "USD");
  assert.equal(monthlyPlanFor("Vendor").currency, "USD");
  assert.equal(monthlyPlanFor("Venue").currency, "USD");
  assert.deepEqual(displayedPlanFor("Couple", "USD"), { amount: "5.00", currency: "USD" });
  assert.deepEqual(displayedPlanFor("Vendor", "USD"), { amount: "15.00", currency: "USD" });
  assert.deepEqual(displayedPlanFor("Venue", "USD"), { amount: "20.00", currency: "USD" });
  assert.deepEqual(displayedPlanFor("Vendor", "ZAR"), { amount: "15.00", currency: "USD" });
  assert.deepEqual(displayedPlanFor("Venue", "ZAR"), { amount: "20.00", currency: "USD" });
});

test("the reference USD/ZAR quote is validated and converted to a two-decimal rand amount", async () => {
  const today = new Date().toISOString().slice(0, 10);
  let calledUrl = "";
  const quote = await getUsdZarQuote(async (url) => {
    calledUrl = String(url);
    return new Response(JSON.stringify({ base: "USD", quote: "ZAR", rate: 18.75, date: today }), { status: 200 });
  });

  assert.match(calledUrl, /api\.frankfurter\.dev\/v2\/rate\/usd\/zar/);
  assert.deepEqual(quote, { rate: 18.75, rateDate: today, source: "Frankfurter reference rate" });
  assert.equal(zarMonthlyAmountFromUsd("5.00", quote.rate), "93.75");
  assert.equal(zarMonthlyAmountFromUsd("15.00", quote.rate), "281.25");
  assert.equal(zarMonthlyAmountFromUsd("20.00", quote.rate), "375.00");
  assert.equal(zarMonthlyAmountFromUsd("5.01", 18.75), "93.94");
});

test("invalid, stale, or unavailable FX quotes cannot be used to start a mandate", async () => {
  const invalid = async (payload) => getUsdZarQuote(async () => new Response(JSON.stringify(payload), { status: 200 }));
  await assert.rejects(invalid({ base: "ZAR", quote: "USD", rate: 18.75, date: new Date().toISOString().slice(0, 10) }));
  await assert.rejects(invalid({ base: "USD", quote: "ZAR", rate: 18.75, date: "2000-01-01" }));
  await assert.rejects(getUsdZarQuote(async () => new Response("unavailable", { status: 503 })));
});

test("PayFast uses the app's canonical site URL instead of a duplicate setting", () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const originalPayFastUrl = process.env.PAYFAST_APP_URL;
  process.env.NEXT_PUBLIC_SITE_URL = "https://staging.example.test/";
  delete process.env.PAYFAST_APP_URL;

  try {
    assert.equal(payFastConfig().appUrl, "https://staging.example.test/");
  } finally {
    if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    if (originalPayFastUrl === undefined) delete process.env.PAYFAST_APP_URL;
    else process.env.PAYFAST_APP_URL = originalPayFastUrl;
  }
});

test("PayFast recurring API signature covers the sorted request headers and passphrase", () => {
  const passphrase = "captured-test-passphrase";
  const merchantId = "12345678";
  const timestamp = new Date("2026-12-06T12:34:56.000Z");
  const headers = payFastApiHeaders(passphrase, merchantId, timestamp);
  const signatureBase = [
    "merchant-id=12345678",
    "passphrase=captured-test-passphrase",
    "timestamp=2026-12-06T12%3A34%3A56.000Z",
    "version=v1",
  ].join("&");

  assert.equal(
    headers.signature,
    createHash("md5").update(signatureBase).digest("hex"),
  );
  assert.deepEqual(Object.keys(headers).sort(), ["merchant-id", "signature", "timestamp", "version"]);
  assert.equal(JSON.stringify(headers).includes(passphrase), false);
});

test("only Vercel staging permits the exact PayFast Sandbox form destination", async () => {
  const { default: config } = await import("../../next.config.ts");
  const savedEnv = process.env.VERCEL_ENV;
  const savedRef = process.env.VERCEL_GIT_COMMIT_REF;
  try {
    for (const [env, ref, allowed] of [
      ["preview", "staging", true],
      ["preview", "feature/checkout", false],
      ["production", "main", false],
      ["production", "staging", false],
    ]) {
      process.env.VERCEL_ENV = env;
      process.env.VERCEL_GIT_COMMIT_REF = ref;
      const rules = await config.headers();
      const policy = rules.find((rule) => rule.source === "/:path*").headers
        .find((header) => header.key === "Content-Security-Policy").value;
      assert.equal(
        policy.split(";").map((part) => part.trim()).find((part) => part.startsWith("form-action ")),
        allowed ? "form-action 'self' https://sandbox.payfast.co.za" : "form-action 'self'",
      );
    }
  } finally {
    if (savedEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = savedEnv;
    if (savedRef === undefined) delete process.env.VERCEL_GIT_COMMIT_REF;
    else process.env.VERCEL_GIT_COMMIT_REF = savedRef;
  }
});
