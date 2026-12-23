import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

process.env.NODE_ENV = "test";
const {
  displayedPlanFor,
  getUsdZarQuote,
  monthlyPlanFor,
  payFastApiHeaders,
  payFastOrderedSignature,
  payFastConfig,
  payFastModeAllowed,
  subscriptionTaxForCountry,
  zarMonthlyAmountFromUsd,
} = await import("../../lib/billing/payfast.ts");
const { payFastFormActionForEnv } = await import("../../lib/billing/payfast-csp.ts");
const {
  escapeInvoiceHtml,
  invoiceSellerDetailsFromEnvironment,
  renderTaxInvoiceHtml,
  subscriptionInvoiceNumber,
} = await import("../../lib/billing/invoice-format.ts");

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

test("unregistered seller charges no VAT for South African or international subscriptions", () => {
  assert.deepEqual(subscriptionTaxForCountry("ZA", "93.75"), {
    vatRate: 0,
    netAmount: "93.75",
    vatAmount: "0.00",
    grossAmount: "93.75",
  });
  assert.deepEqual(subscriptionTaxForCountry("US", "93.75"), {
    vatRate: 0,
    netAmount: "93.75",
    vatAmount: "0.00",
    grossAmount: "93.75",
  });
  assert.deepEqual(subscriptionTaxForCountry("GB", "1.00"), {
    vatRate: 0,
    netAmount: "1.00",
    vatAmount: "0.00",
    grossAmount: "1.00",
  });
  assert.throws(() => subscriptionTaxForCountry("ZA", "0.00"));
  assert.throws(() => subscriptionTaxForCountry("ZA", "invalid"));
});

test("invoice setup requires verified seller identity and generates stable sequential invoice numbers", () => {
  assert.equal(invoiceSellerDetailsFromEnvironment({}), null);
  assert.deepEqual(invoiceSellerDetailsFromEnvironment({
    INVOICE_SELLER_LEGAL_NAME: "Yes Planner (Pty) Ltd",
    INVOICE_SELLER_REGISTERED_ADDRESS: "Registered address, Cape Town, South Africa",
    INVOICE_SELLER_VAT_NUMBER: "VAT-TEST-123",
    INVOICE_SELLER_EMAIL: "billing@example.test",
  }), {
    sellerName: "Yes Planner (Pty) Ltd",
    sellerAddress: "Registered address, Cape Town, South Africa",
    sellerVatNumber: "",
    sellerEmail: "billing@example.test",
  });

  const date = new Date("2026-12-15T12:00:00.000Z");
  const first = subscriptionInvoiceNumber(27, date);
  assert.equal(first, subscriptionInvoiceNumber(27, date));
  assert.notEqual(first, subscriptionInvoiceNumber(28, date));
  assert.equal(first, "YP-SUB-2026-0000027");
  assert.throws(() => subscriptionInvoiceNumber(0, date));
});

test("tax invoice HTML contains itemized VAT and safely escapes account and seller data", () => {
  const html = renderTaxInvoiceHtml({
    invoiceNumber: "YP-SUB-202612-0123456789ABCDEF",
    issuedAt: new Date("2026-12-15T12:00:00.000Z"),
    paymentDate: new Date("2026-12-15T12:00:00.000Z"),
    sellerName: "Yes Planner <script>",
    sellerAddress: "1 Sample Road & Main Street",
    sellerVatNumber: "VAT-001",
    sellerEmail: "billing@example.test",
    buyerName: "Alex & Rose",
    buyerEmail: "couple@example.test",
    description: "Couple AI monthly subscription",
    currency: "ZAR",
    netAmount: "100.00",
    vatRate: 0.15,
    vatAmount: "15.00",
    grossAmount: "115.00",
    paymentReference: "pf-transaction-22",
  });
  assert.match(html, /Subtotal excluding VAT/);
  assert.match(html, /VAT \(15%\)/);
  assert.match(html, /ZAR 115\.00/);
  assert.match(html, /Yes Planner &lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.equal(escapeInvoiceHtml("<&>\"'"), "&lt;&amp;&gt;&quot;&#39;");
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

test("PayFast mode selects separate credentials and endpoints, defaulting safely to sandbox", () => {
  const keys = ["PAYFAST_MODE", "PAYFAST_SANDBOX_MERCHANT_ID", "PAYFAST_SANDBOX_MERCHANT_KEY", "PAYFAST_SANDBOX_PASSPHRASE", "PAYFAST_LIVE_MERCHANT_ID", "PAYFAST_LIVE_MERCHANT_KEY", "PAYFAST_LIVE_PASSPHRASE"];
  const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    delete process.env.PAYFAST_MODE;
    process.env.PAYFAST_SANDBOX_MERCHANT_ID = "sandbox-id";
    process.env.PAYFAST_SANDBOX_MERCHANT_KEY = "sandbox-key";
    process.env.PAYFAST_SANDBOX_PASSPHRASE = "sandbox-pass";
    process.env.PAYFAST_LIVE_MERCHANT_ID = "live-id";
    process.env.PAYFAST_LIVE_MERCHANT_KEY = "live-key";
    process.env.PAYFAST_LIVE_PASSPHRASE = "live-pass";
    assert.deepEqual(payFastConfig(), {
      mode: "sandbox",
      merchantId: "sandbox-id",
      merchantKey: "sandbox-key",
      passphrase: "sandbox-pass",
      appUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "",
      baseUrl: "https://sandbox.payfast.co.za/eng/process",
      validationUrl: "https://sandbox.payfast.co.za/eng/query/validate",
      apiBaseUrl: "https://api.payfast.co.za",
      provider: "payfast-sandbox",
    });
    process.env.PAYFAST_MODE = "live";
    const live = payFastConfig();
    assert.equal(live.mode, "live");
    assert.equal(live.merchantId, "live-id");
    assert.equal(live.merchantKey, "live-key");
    assert.equal(live.passphrase, "live-pass");
    assert.equal(live.baseUrl, "https://www.payfast.co.za/eng/process");
    assert.equal(live.validationUrl, "https://www.payfast.co.za/eng/query/validate");
    assert.equal(live.provider, "payfast-live");
  } finally {
    for (const key of keys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
});

test("live PayFast is allowed only in the production deployment", () => {
  assert.equal(payFastModeAllowed("sandbox", "preview"), true);
  assert.equal(payFastModeAllowed("live", "preview"), false);
  assert.equal(payFastModeAllowed("live", "production"), true);
  assert.equal(payFastModeAllowed("live", undefined), false);
});

test("PayFast recurring API signature covers the sorted request headers and passphrase", () => {
  const passphrase = "reference phrase !~";
  const merchantId = "12345678";
  const timestamp = new Date("2026-12-06T22:34:56.987Z");
  const headers = payFastApiHeaders(passphrase, merchantId, timestamp);
  assert.equal(headers.timestamp, "2026-12-07T00:34:56");
  // Reference digest independently calculated from PHP-style URL encoded test values.
  assert.equal(headers.signature, "9ffcced054fdba0f683408043bccfb45");
  assert.deepEqual(Object.keys(headers).sort(), ["merchant-id", "signature", "timestamp", "version"]);
  assert.equal(JSON.stringify(headers).includes(passphrase), false);
});

test("PayFast form actions are limited to the selected deployment mode", () => {
  assert.equal(payFastFormActionForEnv("preview", "staging", "sandbox"), " https://sandbox.payfast.co.za");
  assert.equal(payFastFormActionForEnv("preview", "feature/checkout", "sandbox"), "");
  assert.equal(payFastFormActionForEnv("production", "main", "sandbox"), "");
  assert.equal(payFastFormActionForEnv("production", "main", "live"), " https://www.payfast.co.za");
  assert.equal(payFastFormActionForEnv("production", "staging", "live"), " https://www.payfast.co.za");
});


test("hosted Vendor and Venue signature uses posted field order and preserves the fixture amount", () => {
  for (const accountType of ["Vendor", "Venue"]) {
    const fields = { merchant_id: "10000100", merchant_key: "sandbox-test", amount: "0.00", item_name: `Yes Planner ${accountType} monthly plan`, subscription_type: "1", billing_date: "2027-01-22", recurring_amount: "306.84", frequency: "3", cycles: "0" };
    // Independently calculated reference hashes for fictional test data, not merchant credentials.
    const expected = accountType === "Vendor"
      ? "0759dcdbe653ce49513b647d6270347b"
      : "e5eeff51b17e93110d91f8e13ca53907";
    assert.equal(payFastOrderedSignature(fields, "test fixture !"), expected);
  }
});


test("ordinary invoices omit VAT registration, tax invoice labels and the VAT line", () => {
  const when = new Date("2026-12-23T12:00:00Z");
  const html = renderTaxInvoiceHtml({ invoiceNumber: "YP-SUB-2026-0000001", issuedAt: when, paymentDate: when, sellerName: "Sample Seller", sellerAddress: "Example address", sellerVatNumber: "", sellerEmail: "", buyerName: "Test buyer", buyerEmail: "", description: "Vendor subscription", currency: "ZAR", netAmount: "266.82", vatRate: 0, vatAmount: "0.00", grossAmount: "266.82", paymentReference: "test-reference" });
  assert.match(html, /<title>Invoice /);
  assert.doesNotMatch(html, /VAT registration number|Subtotal excluding VAT|Tax invoice/);
  assert.match(html, /ZAR 266\.82/);
});
