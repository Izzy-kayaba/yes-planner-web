import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { ensureMongoIndexes, mongoDb } from "@/lib/mongodb";
import { payFastConfig, payFastOrderedSignature, payFastSignature, safeString } from "@/lib/billing/payfast";

function signaturesMatch(received: string, expected: string) {
  return (
    received.length === expected.length &&
    timingSafeEqual(Buffer.from(received), Buffer.from(expected))
  );
}

export async function POST(request: Request) {
  const config = payFastConfig();
  if (!config.merchantId || !config.merchantKey || !config.passphrase) {
    return NextResponse.json(
      { message: "Payment notifications are not configured." },
      { status: 503 },
    );
  }
  const form = await request.formData();
  const fields = Object.fromEntries(
    [...form.entries()].map(([key, value]) => [key, String(value)]),
  );
  const receivedSignature = safeString(fields.signature).toLowerCase();
  const orderedSignatureValid = signaturesMatch(receivedSignature, payFastOrderedSignature(fields, config.passphrase, true));
  if (
    (!orderedSignatureValid && !signaturesMatch(receivedSignature, payFastSignature(fields, config.passphrase))) ||
    fields.merchant_id !== config.merchantId
  ) {
    return NextResponse.json({ message: "Invalid payment notification." }, { status: 400 });
  }

  const paymentId = safeString(fields.m_payment_id);
  const providerTransactionId = safeString(fields.pf_payment_id);
  if (!paymentId || !providerTransactionId) {
    return NextResponse.json({ message: "Payment notification is incomplete." }, { status: 400 });
  }
  await ensureMongoIndexes();
  const payment = await mongoDb.collection("billingPayments").findOne({ paymentId });
  if (!payment || payment.provider !== "payfast-sandbox") {
    return NextResponse.json({ message: "Payment not found." }, { status: 404 });
  }

  if (payment.accountType === "Couple" && (!orderedSignatureValid || payment.planId !== "couple-ai")) {
    return NextResponse.json({ message: "Invalid Couple AI payment notification." }, { status: 400 });
  }

  // Check the signed notification with PayFast itself before recording any status change.
  let validation: Response;
  try {
    validation = await fetch("https://sandbox.payfast.co.za/eng/query/validate", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return NextResponse.json({ message: "Payment verification is pending." }, { status: 503 });
  }
  if (!validation.ok || (await validation.text()).trim() !== "VALID") {
    return NextResponse.json({ message: "Payment verification is pending." }, { status: 503 });
  }

  const events = mongoDb.collection("billingEvents");
  try {
    await events.updateOne(
      { providerTransactionId },
      {
        $setOnInsert: {
          provider: "payfast-sandbox",
          providerTransactionId,
          paymentId,
          userId: payment.userId,
          paymentStatus: safeString(fields.payment_status).toUpperCase(),
          receivedAt: new Date(),
          state: "received",
        },
      },
      { upsert: true },
    );
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === 11000))
      throw error;
  }
  const claimed = await events.findOneAndUpdate(
    {
      providerTransactionId,
      $or: [{ state: "received" }, { state: "processing", claimExpiresAt: { $lte: new Date() } }],
    },
    {
      $set: {
        state: "processing",
        claimExpiresAt: new Date(Date.now() + 30_000),
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
  if (!claimed) {
    return new NextResponse("OK", { status: 200 });
  }

  const paymentStatus = safeString(fields.payment_status).toUpperCase();
  const gross = Number(fields.amount_gross);
  const allowedAmounts = new Set(
    [payment.initialAmount, payment.amount].map((amount) => Number(amount).toFixed(2)),
  );
  if (
    paymentStatus === "COMPLETE" &&
    (!Number.isFinite(gross) || !allowedAmounts.has(gross.toFixed(2)))
  ) {
    await events.updateOne(
      { providerTransactionId, state: "processing" },
      {
        $set: { state: "ignored", reason: "amount-mismatch", updatedAt: new Date() },
        $unset: { claimExpiresAt: "" },
      },
    );
    await mongoDb
      .collection("billingPayments")
      .updateOne({ paymentId }, { $set: { status: "amount-mismatch", updatedAt: new Date() } });
    return new NextResponse("OK", { status: 200 });
  }

  const now = new Date();
  const paymentUpdate =
    paymentStatus === "COMPLETE" ? "complete" : paymentStatus.toLowerCase() || "pending";
  await mongoDb
    .collection("billingPayments")
    .updateOne(
      { paymentId },
      { $set: { status: paymentUpdate, providerTransactionId, updatedAt: now } },
    );

  const subscriptions = mongoDb.collection("subscriptions");
  if (paymentStatus === "COMPLETE") {
    const providerToken = safeString(fields.token);
    if (!providerToken) {
      await subscriptions.updateOne(
        { userId: payment.userId, checkoutPaymentId: paymentId },
        {
          $set: { status: "setup_incomplete", updatedAt: now },
          $unset: { checkoutPaymentId: "", checkoutExpiresAt: "" },
        },
      );
      await events.updateOne(
        { providerTransactionId, state: "processing" },
        { $set: { state: "applied", updatedAt: now }, $unset: { claimExpiresAt: "" } },
      );
      return new NextResponse("OK", { status: 200 });
    }
    const suppliedNextRun = safeString(fields.billing_date);
    const parsedNextRun = suppliedNextRun ? new Date(`${suppliedNextRun}T00:00:00.000Z`) : null;
    const nextBillingDate =
      parsedNextRun && Number.isFinite(parsedNextRun.getTime())
        ? parsedNextRun
        : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    await subscriptions.updateOne(
      {
        userId: payment.userId,
        $or: [{ checkoutPaymentId: paymentId }, {
          providerSubscriptionId: providerToken,
          ...(payment.accountType === "Couple" ? { status: { $ne: "cancelled" } } : {}),
        }],
      },
      {
        $set: {
          userId: payment.userId,
          accountType: payment.accountType,
          planId: payment.accountType === "Couple" ? "couple-ai" : `${String(payment.accountType).toLowerCase()}-monthly`,
          provider: "payfast-sandbox",
          providerSubscriptionId: providerToken,
          status: "active",
          amount: payment.amount,
          currency: payment.currency,
          usdMonthlyPrice: payment.usdMonthlyPrice,
          exchangeRate: payment.exchangeRate,
          exchangeRateDate: payment.exchangeRateDate,
          exchangeRateSource: payment.exchangeRateSource,
          exchangeRateLockedAt: payment.exchangeRateLockedAt,
          trialEndsAt: payment.trialEndsAt,
          lastPaidAt: now,
          nextBillingDate,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
        $unset: { checkoutPaymentId: "", checkoutExpiresAt: "", pastDueAt: "" },
      },
      { upsert: payment.accountType !== "Couple" },
    );
  } else if (paymentStatus === "FAILED" || paymentStatus === "CANCELLED") {
    const currentSubscription = await subscriptions.findOne({ userId: payment.userId });
    const notifiedToken = safeString(fields.token);
    const isExistingMandateFailure = Boolean(
      currentSubscription?.providerSubscriptionId &&
      notifiedToken === currentSubscription.providerSubscriptionId &&
      ["active", "past_due"].includes(String(currentSubscription.status)),
    );
    if (isExistingMandateFailure) {
      const pastDueAt = currentSubscription?.status === "past_due"
        ? currentSubscription.pastDueAt ?? currentSubscription.updatedAt ?? now
        : now;
      const cancelAt = currentSubscription?.nextBillingDate instanceof Date && currentSubscription.nextBillingDate > now
        ? currentSubscription.nextBillingDate
        : now;
      await subscriptions.updateOne(
        { userId: payment.userId, providerSubscriptionId: notifiedToken },
        {
          $set: {
            status: paymentStatus === "CANCELLED" ? "cancelled" : "past_due",
            updatedAt: now,
            ...(paymentStatus === "FAILED" ? { pastDueAt } : { cancelAt, cancelledAt: now }),
          },
          $unset: { checkoutPaymentId: "", checkoutExpiresAt: "" },
        },
      );
    } else {
      // A failed first checkout is not a failed renewal and must not create a grace-period entitlement.
      const trialStillOpen = payment.accountType !== "Couple" &&
        payment.trialEndsAt instanceof Date && payment.trialEndsAt > now;
      await subscriptions.updateOne(
        { userId: payment.userId, checkoutPaymentId: paymentId },
        {
          $set: {
            status: trialStillOpen ? "trial" : "payment_required",
            updatedAt: now,
          },
          $unset: { checkoutPaymentId: "", checkoutExpiresAt: "" },
        },
      );
    }
  }
  await events.updateOne(
    { providerTransactionId, state: "processing" },
    { $set: { state: "applied", updatedAt: now }, $unset: { claimExpiresAt: "" } },
  );
  return new NextResponse("OK", { status: 200 });
}
