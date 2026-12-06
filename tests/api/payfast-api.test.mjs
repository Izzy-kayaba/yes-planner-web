import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

process.env.NODE_ENV = "test";
const { payFastApiHeaders } = await import("../../lib/billing/payfast.ts");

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
