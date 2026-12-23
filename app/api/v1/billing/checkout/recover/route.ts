import { NextResponse } from "next/server";
import { getAuthorizedSession } from "@/lib/auth/session";
import {
  canReleaseAbandonedSandboxCheckout,
  confirmedTerminalCheckout,
  confirmedTerminalProviderResponse,
  expiredCheckout,
  recoveredCheckoutStatus,
} from "@/lib/billing/checkout-recovery";
import { payFastApiHeaders, payFastConfig, payFastModeAllowed } from "@/lib/billing/payfast";
import { mongoDb } from "@/lib/mongodb";

/** Explicit reconciliation; never initiate a checkout or charge a customer here. */
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ message: "This request could not be verified." }, { status: 403 });
  }
  const session = await getAuthorizedSession(request.headers);
  if (!session || session.user.emailVerified !== true) {
    return NextResponse.json({ message: "Authentication required." }, { status: 401 });
  }
  const accountType = session.user.accountType;
  if (!["Couple", "Vendor", "Venue"].includes(String(accountType))) {
    return NextResponse.json({ message: "Subscription management is unavailable." }, { status: 403 });
  }
  const user = await mongoDb.collection("user").findOne(
    { email: session.user.email.toLowerCase() },
    { projection: { _id: 1 } },
  );
  if (!user) return NextResponse.json({ message: "Account could not be found." }, { status: 404 });

  const userId = String(user._id);
  const subscriptions = mongoDb.collection("subscriptions");
  const subscription = await subscriptions.findOne({ userId });
  const unresolved = () => NextResponse.json({ status: "unresolved" });
  if (!subscription || subscription.status !== "checkout_pending") {
    return NextResponse.json({ status: "not_pending" });
  }
  if (!expiredCheckout({ status: subscription.status, checkoutExpiresAt: subscription.checkoutExpiresAt }) || subscription.providerSubscriptionId ||
      typeof subscription.checkoutPaymentId !== "string") return unresolved();

  const config = payFastConfig();
  const paymentId = subscription.checkoutPaymentId;
  const expectedPlanId = accountType === "Couple" ? "couple-ai" : String(accountType).toLowerCase() + "-monthly";
  const payment = await mongoDb.collection("billingPayments").findOne({
    paymentId, userId, accountType, planId: expectedPlanId, provider: config.provider,
  });
  if (!payment || ["complete", "amount-mismatch"].includes(String(payment.status))) return unresolved();

  const events = mongoDb.collection("billingEvents");
  // A successful notification, even one awaiting reconciliation, must never be discarded.
  if (await events.findOne({ paymentId, userId, provider: config.provider, paymentStatus: "COMPLETE" })) {
    return unresolved();
  }
  const providerTransactionId = typeof payment.providerTransactionId === "string" ? payment.providerTransactionId : "";
  const anyEvent = await events.findOne({ paymentId, userId, provider: config.provider });
  // Only isolated Vercel previews can release a day-old, unstarted sandbox attempt.
  // This is a test reset, not evidence of provider cancellation, and never grants access.
  const sandboxRelease = canReleaseAbandonedSandboxCheckout({
    mode: config.mode, deploymentEnvironment: process.env.VERCEL_ENV,
    paymentStatus: payment.status, providerTransactionId,
    hasPaymentEvidence: Boolean(anyEvent), checkoutExpiresAt: subscription.checkoutExpiresAt,
  });
  if (!providerTransactionId && !sandboxRelease) return unresolved();
  const terminalEvent = providerTransactionId ? await events.findOne({
    paymentId, userId, provider: config.provider, providerTransactionId,
    state: "applied", paymentStatus: { $in: ["FAILED", "CANCELLED"] },
  }) : null;
  let confirmed = Boolean(terminalEvent && confirmedTerminalCheckout(payment.status));

  // A read-only provider check is possible only with PayFast's own transaction reference.
  if (!confirmed && providerTransactionId && payFastModeAllowed(config.mode) && config.merchantId && config.passphrase) {
    try {
      const url = new URL("/process/query/" + encodeURIComponent(providerTransactionId), config.apiBaseUrl);
      if (config.mode === "sandbox") url.searchParams.set("testing", "true");
      const response = await fetch(url, {
        headers: payFastApiHeaders(config.passphrase, config.merchantId),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      confirmed = response.ok && confirmedTerminalProviderResponse(await response.json(), paymentId, providerTransactionId);
    } catch {
      // No response or an unknown status cannot authorize a retry.
    }
  }
  if (!confirmed && !sandboxRelease) return unresolved();

  // Recheck for a completed notification and compare-and-set the exact pending attempt.
  // If any newer checkout or subscription has replaced it, leave that state untouched.
  if (await events.findOne({ paymentId, userId, provider: config.provider, paymentStatus: "COMPLETE" })) return unresolved();
  if (sandboxRelease && (await events.findOne({ paymentId, userId, provider: config.provider }) ||
      !await mongoDb.collection("billingPayments").findOne({ paymentId, userId, provider: config.provider, status: "checkout-created",
        $or: [{ providerTransactionId: { $exists: false } }, { providerTransactionId: null }, { providerTransactionId: "" }] }))) return unresolved();
  const now = new Date();
  const result = await subscriptions.updateOne({
    _id: subscription._id,
    userId, status: "checkout_pending", checkoutPaymentId: paymentId,
    checkoutExpiresAt: subscription.checkoutExpiresAt,
    $or: [{ providerSubscriptionId: { $exists: false } }, { providerSubscriptionId: null }, { providerSubscriptionId: "" }],
  }, {
    $set: {
      status: recoveredCheckoutStatus(String(accountType), payment.trialEndsAt, now),
      updatedAt: now,
      lastCheckoutRecovery: { paymentId, providerTransactionId, ...(sandboxRelease
        ? { releasedAt: now, source: "sandbox-preview-test-reset" }
        : { confirmedAt: now, source: terminalEvent ? "verified-notification" : "provider-query" }) },
    },
    $unset: { checkoutPaymentId: "", checkoutExpiresAt: "" },
  });
  return NextResponse.json({ status: result.modifiedCount === 1 ? (sandboxRelease ? "sandbox_released" : "released") : "not_pending" });
}