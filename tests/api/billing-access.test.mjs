import assert from "node:assert/strict";
import test from "node:test";
import { resolveBusinessPlanAccess, businessTrialBlocksCheckout, PAYMENT_GRACE_MS } from "../../lib/billing/access-rules.ts";

const now = Date.parse("2026-12-08T12:00:00.000Z");
const day = 24 * 60 * 60 * 1000;

test("business accounts retain full access for 30 days from account creation", () => {
  const result = resolveBusinessPlanAccess({
    accountType: "Vendor",
    createdAt: new Date(now - 29 * day),
    subscription: null,
  }, now);
  assert.equal(result.allowed, true);
  assert.equal(result.reason, "trial");
  assert.equal(result.trialEndsAt?.getTime(), now + day);
});

test("a matching paid plan remains active through its paid billing date", () => {
  const result = resolveBusinessPlanAccess({
    accountType: "Venue",
    createdAt: new Date(now - 90 * day),
    subscription: { accountType: "Venue", planId: "venue-monthly", status: "active", nextBillingDate: new Date(now + day) },
  }, now);
  assert.equal(result.allowed, true);
  assert.equal(result.reason, "active");
});

test("cancelled subscriptions preserve access only until the effective cancellation date", () => {
  const input = {
    accountType: "Vendor",
    createdAt: new Date(now - 90 * day),
    subscription: { accountType: "Vendor", planId: "vendor-monthly", status: "cancelled", cancelAt: new Date(now + day) },
  };
  assert.equal(resolveBusinessPlanAccess(input, now).reason, "cancelled-until");
  assert.equal(resolveBusinessPlanAccess(input, now + 2 * day).allowed, false);
});

test("failed renewals receive a seven-day access grace, then are blocked", () => {
  const failedAt = now - 2 * day;
  const input = {
    accountType: "Venue",
    createdAt: new Date(now - 90 * day),
    subscription: { accountType: "Venue", planId: "venue-monthly", status: "past_due", pastDueAt: new Date(failedAt) },
  };
  const duringGrace = resolveBusinessPlanAccess(input, now);
  assert.equal(duringGrace.allowed, true);
  assert.equal(duringGrace.reason, "payment-grace");
  assert.equal(duringGrace.accessUntil?.getTime(), failedAt + PAYMENT_GRACE_MS);
  assert.equal(resolveBusinessPlanAccess(input, failedAt + PAYMENT_GRACE_MS).allowed, false);
});

test("an account cannot use another business type's active subscription", () => {
  const result = resolveBusinessPlanAccess({
    accountType: "Vendor",
    createdAt: new Date(now - 90 * day),
    subscription: { accountType: "Venue", status: "active" },
  }, now);
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "payment-required");
});


test("vendor and venue checkout are blocked throughout the trial, but permitted at expiry", () => {
  for (const type of ["Vendor", "Venue"]) {
    const expires = new Date(now + day);
    assert.equal(businessTrialBlocksCheckout(type, expires, now), true);
    assert.equal(businessTrialBlocksCheckout(type, expires, expires.getTime() - 1), true);
    assert.equal(businessTrialBlocksCheckout(type, expires, expires.getTime()), false);
  }
  assert.equal(businessTrialBlocksCheckout("Couple", new Date(now + day), now), false);
});
