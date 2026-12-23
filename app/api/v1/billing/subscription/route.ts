import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { payFastApiHeaders, payFastConfig, payFastModeAllowed } from "@/lib/billing/payfast";
import { mongoDb } from "@/lib/mongodb";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ message: "This request could not be verified." }, { status: 403 });
  }
  const authentication = await requireApiSession(request.headers, { allowUnpaidPlan: true });
  if ("error" in authentication) return authentication.error;
  const { accountType } = authentication.session.user;
  if (accountType !== "Couple" && accountType !== "Vendor" && accountType !== "Venue") {
    return NextResponse.json({ message: "Subscription management is unavailable for this account." }, { status: 403 });
  }
  const user = await mongoDb.collection("user").findOne(
    { email: authentication.session.user.email.toLowerCase() },
    { projection: { _id: 1 } },
  );
  if (!user) return NextResponse.json({ message: "Account could not be found." }, { status: 404 });
  const subscriptions = mongoDb.collection("subscriptions");
  const subscription = await subscriptions.findOne({ userId: String(user._id) });
  const config = payFastConfig();
  if (accountType === "Couple" && subscription?.planId !== "couple-ai") {
    return NextResponse.json({ message: "There is no active Couple AI subscription to cancel." }, { status: 409 });
  }
  if (subscription?.status === "cancelled" && subscription.cancelAt instanceof Date) {
    return NextResponse.json({ status: "cancelled", accessUntil: subscription.cancelAt.toISOString() });
  }
  if (!(["active", "past_due"].includes(String(subscription?.status))) || subscription?.provider !== config.provider || typeof subscription.providerSubscriptionId !== "string") {
    return NextResponse.json({ message: "There is no active PayFast subscription to cancel." }, { status: 409 });
  }

  if (!payFastModeAllowed(config.mode) || !config.merchantId || !config.passphrase) {
    return NextResponse.json({ message: "PayFast subscription management is not configured." }, { status: 503 });
  }
  const apiBase = config.apiBaseUrl;
  const url = new URL(`${apiBase}/subscriptions/${encodeURIComponent(subscription.providerSubscriptionId)}/cancel`);
  if (config.baseUrl.includes("sandbox")) url.searchParams.set("testing", "true");

  const providerNextPayment = subscription.nextBillingDate instanceof Date
    ? subscription.nextBillingDate
    : null;
  if (!providerNextPayment || !Number.isFinite(providerNextPayment.getTime())) {
    return NextResponse.json({ message: "The next billing date is not available, so access cannot be ended safely." }, { status: 409 });
  }
  let accessUntil = providerNextPayment > new Date() ? providerNextPayment : new Date();
  if (subscription.status === "past_due") {
    const pastDueAt = subscription.pastDueAt instanceof Date
      ? subscription.pastDueAt
      : subscription.updatedAt instanceof Date ? subscription.updatedAt : new Date();
    const graceEnd = new Date(pastDueAt.getTime() + 7 * 24 * 60 * 60 * 1000);
    if (graceEnd > accessUntil) accessUntil = graceEnd;
  }

  let response: Response;
  let cancellationConfirmed = false;
  try {
    response = await fetch(url, {
      method: "PUT",
      headers: payFastApiHeaders(config.passphrase, config.merchantId),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const result = await response.json().catch(() => null);
    cancellationConfirmed = response.ok && result?.status === "success" && result?.data?.response === true;
  } catch {
    // A timeout can happen after PayFast applied the cancellation; reconcile before reporting failure.
  }

  if (!cancellationConfirmed) {
    try {
      const statusResponse = await fetch(new URL(`${apiBase}/subscriptions/${encodeURIComponent(subscription.providerSubscriptionId)}/fetch${url.search}`), {
        method: "GET",
        headers: payFastApiHeaders(config.passphrase, config.merchantId),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      const status = await statusResponse.json().catch(() => null);
      const providerStatus = String(status?.data?.response?.status_text ?? "").toUpperCase();
      cancellationConfirmed = statusResponse.ok && ["CANCELLED", "CANCELED"].includes(providerStatus);
    } catch {
      // Keep the local entitlement unchanged until the provider's state can be confirmed.
    }
  }
  if (!cancellationConfirmed) {
    return NextResponse.json({ message: "PayFast did not confirm the cancellation. Check the subscription status before trying again." }, { status: 502 });
  }

  const now = new Date();
  const update = await subscriptions.updateOne(
    { userId: String(user._id), status: "active", providerSubscriptionId: subscription.providerSubscriptionId },
    { $set: { status: "cancelled", cancelledAt: now, cancelAt: accessUntil, updatedAt: now } },
  );
  if (update.matchedCount !== 1) {
    const latest = await subscriptions.findOne({ userId: String(user._id) });
    if (latest?.status !== "cancelled" || !(latest.cancelAt instanceof Date)) {
      return NextResponse.json({ message: "PayFast confirmed the cancellation, but the saved status needs reconciliation." }, { status: 503 });
    }
    return NextResponse.json({ status: "cancelled", accessUntil: latest.cancelAt.toISOString() });
  }
  return NextResponse.json({ status: "cancelled", accessUntil: accessUntil.toISOString() });
}
