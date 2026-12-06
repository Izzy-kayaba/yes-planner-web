import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

process.env.NODE_ENV = "test";
const { payFastApiHeaders, payFastConfig } = await import("../../lib/billing/payfast.ts");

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
