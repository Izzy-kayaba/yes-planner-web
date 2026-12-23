import assert from "node:assert/strict";
import test from "node:test";
import { canReleaseAbandonedSandboxCheckout, expiredCheckout, confirmedTerminalCheckout, confirmedTerminalProviderResponse, recoveredCheckoutStatus } from "../../lib/billing/checkout-recovery.ts";

const now = new Date("2026-12-23T11:00:00Z");
const expired = new Date("2026-12-23T10:00:00Z");

test("only an expired pending checkout is eligible for reconciliation, not automatic release", () => {
  assert.equal(expiredCheckout({ status: "checkout_pending", checkoutExpiresAt: expired }, now), true);
  assert.equal(expiredCheckout({ status: "active", checkoutExpiresAt: expired }, now), false);
  assert.equal(expiredCheckout({ status: "checkout_pending" }, now), false);
  assert.equal(expiredCheckout({ status: "checkout_pending", checkoutExpiresAt: new Date("2026-12-24") }, now), false);
});

test("only confirmed terminal results can release a checkout", () => {
  for (const value of ["FAILED", "CANCELLED"]) assert.equal(confirmedTerminalCheckout(value), true);
  for (const value of ["PENDING", "COMPLETE", "NOT_AVAILABLE", "checkout-created", null]) assert.equal(confirmedTerminalCheckout(value), false);
});

test("provider query must confirm the exact prior payment and not return a mandate token", () => {
  const response = { status: "success", data: { response: { pf_payment_id: 123, m_payment_id: "attempt-1", status: "FAILED" } } };
  assert.equal(confirmedTerminalProviderResponse(response, "attempt-1", "123"), true);
  assert.equal(confirmedTerminalProviderResponse(response, "attempt-2", "123"), false);
  assert.equal(confirmedTerminalProviderResponse(response, "attempt-1", "456"), false);
  assert.equal(confirmedTerminalProviderResponse({ ...response, status: "error" }, "attempt-1", "123"), false);
  assert.equal(confirmedTerminalProviderResponse({ data: { response: {} } }, "attempt-1", "123"), false);
  response.data.response.status = "COMPLETE";
  assert.equal(confirmedTerminalProviderResponse(response, "attempt-1", "123"), false);
  response.data.response.status = "CANCELLED";
  response.data.response.token = "existing-mandate";
  assert.equal(confirmedTerminalProviderResponse(response, "attempt-1", "123"), false);
  delete response.data.response.token;
  response.data.response.transaction_token = "sandbox-reference";
  assert.equal(confirmedTerminalProviderResponse(response, "attempt-1", "123"), false);
});

test("release restores only remaining vendor trial or payment-required; no paid entitlement is granted", () => {
  const future = new Date("2026-12-24");
  assert.equal(recoveredCheckoutStatus("Vendor", future, now), "trial");
  assert.equal(recoveredCheckoutStatus("Venue", expired, now), "payment_required");
  assert.equal(recoveredCheckoutStatus("Couple", future, now), "payment_required");
});
test("only a day-old abandoned sandbox checkout in a preview with no evidence can be reset", () => {
  const input = { mode: "sandbox", deploymentEnvironment: "preview", paymentStatus: "checkout-created",
    providerTransactionId: undefined, hasPaymentEvidence: false, checkoutExpiresAt: new Date(now.getTime() - 86400000) };
  assert.equal(canReleaseAbandonedSandboxCheckout(input, now), true);
  for (const patch of [
    { mode: "live" }, { deploymentEnvironment: "production" }, { deploymentEnvironment: undefined },
    { paymentStatus: "complete" }, { paymentStatus: "amount-mismatch" },
    { providerTransactionId: "provider-ref" }, { hasPaymentEvidence: true },
    { checkoutExpiresAt: expired }, { checkoutExpiresAt: undefined },
  ]) assert.equal(canReleaseAbandonedSandboxCheckout({ ...input, ...patch }, now), false);
});
