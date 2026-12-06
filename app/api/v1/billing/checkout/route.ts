import { NextResponse } from "next/server";
import { getAuthorizedSession } from "@/lib/auth/session";
import {
  addOneMonth,
  createPaymentId,
  monthlyPlanFor,
  payFastConfig,
  payFastSignature,
  payFastOrderedSignature,
  type BillableAccount,
} from "@/lib/billing/payfast";
import { ensureMongoIndexes, mongoDb } from "@/lib/mongodb";

const DAY_MS = 24 * 60 * 60 * 1000;

function coupleCheckoutConfigured(config: ReturnType<typeof payFastConfig>) {
  try {
    const url = new URL(config.appUrl);
    return Boolean(monthlyPlanFor("Couple") && config.merchantId && config.merchantKey && config.passphrase &&
      url.protocol === "https:" && !/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(url.hostname));
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  const session = await getAuthorizedSession(request.headers);
  if (!session) return NextResponse.json({ message: "Authentication required." }, { status: 401 });
  const accountType = session.user.accountType;
  if (accountType !== "Couple" && accountType !== "Vendor" && accountType !== "Venue") {
    return NextResponse.json({ accountType, eligible: false }, { status: 403 });
  }
  if (session.user.emailVerified !== true) {
    return NextResponse.json(
      { message: "Verify your email before setting up a subscription." },
      { status: 403 },
    );
  }
  const [user, config] = await Promise.all([
    mongoDb
      .collection("user")
      .findOne({ email: session.user.email }, { projection: { _id: 1, createdAt: 1 } }),
    Promise.resolve(payFastConfig()),
  ]);
  const subscription = user
    ? await mongoDb.collection("subscriptions").findOne({ userId: String(user._id) })
    : null;
  if (accountType === "Couple") {
    const couplePlan = subscription?.planId === "couple-ai" ? subscription : null;
    const activeCouplePlan = couplePlan?.status === "active";
    const pending = couplePlan?.status === "checkout_pending" &&
      couplePlan.checkoutExpiresAt instanceof Date && couplePlan.checkoutExpiresAt > new Date();
    const cancelled = couplePlan?.status === "cancelled";
    return NextResponse.json({
      accountType,
      eligible: true,
      configured: coupleCheckoutConfigured(config),
      coupleAiAvailable: activeCouplePlan || Boolean(cancelled && couplePlan?.cancelAt instanceof Date && couplePlan.cancelAt > new Date()),
      payFastZarAmount: monthlyPlanFor("Couple")?.zarAmount ?? null,
      subscriptionAmount: couplePlan?.amount ?? null,
      checkoutExpiresAt: pending ? couplePlan.checkoutExpiresAt.toISOString() : null,
      subscriptionStatus: activeCouplePlan ? "active" : pending ? "checkout_pending" : cancelled ? "cancelled" : "not_subscribed",
      cancelAt: couplePlan?.cancelAt instanceof Date ? couplePlan.cancelAt.toISOString() : null,
      canCancel: activeCouplePlan && couplePlan?.provider === "payfast-sandbox" && Boolean(couplePlan.providerSubscriptionId),
      planName: "Couple AI",
      nextBillingDate: subscription?.nextBillingDate instanceof Date
        ? subscription.nextBillingDate.toISOString()
        : null,
      paymentStatus: subscription?.status ?? "not_subscribed",
    });
  }
  const createdAt = user?.createdAt instanceof Date ? user.createdAt : new Date();
  const trialEndsAt = new Date(createdAt.getTime() + 30 * DAY_MS);
  const plan = monthlyPlanFor(accountType as BillableAccount);
  return NextResponse.json({
    accountType,
    eligible: true,
    configured: Boolean(
      plan && config.merchantId && config.merchantKey && config.passphrase && config.appUrl,
    ),
    usdMonthlyPrice: plan?.usdMonthlyPrice ?? "10.00",
    payFastZarAmount: plan?.zarAmount ?? null,
    trialEndsAt: trialEndsAt.toISOString(),
    trialDaysRemaining: Math.max(0, Math.ceil((trialEndsAt.getTime() - Date.now()) / DAY_MS)),
    subscriptionStatus:
      subscription?.status ?? (trialEndsAt.getTime() > Date.now() ? "trial" : "payment_required"),
    planName: subscription?.planId === "couple-ai" ? "Couple AI" : `${accountType} monthly plan`,
    subscriptionCurrency: subscription?.currency ?? "ZAR",
    subscriptionAmount: subscription?.amount ?? plan?.zarAmount ?? null,
    nextBillingDate: subscription?.nextBillingDate instanceof Date
      ? subscription.nextBillingDate.toISOString()
      : null,
    cancelAt: subscription?.cancelAt instanceof Date ? subscription.cancelAt.toISOString() : null,
    paymentStatus: subscription?.status ?? (trialEndsAt.getTime() > Date.now() ? "trial" : "payment_required"),
    canCancel: subscription?.status === "active" && subscription?.provider === "payfast-sandbox" && Boolean(subscription?.providerSubscriptionId),
  });
}

export async function POST(request: Request) {
  const session = await getAuthorizedSession(request.headers);
  if (!session) return NextResponse.json({ message: "Authentication required." }, { status: 401 });
  const accountType = session.user.accountType;
  if (accountType !== "Couple" && accountType !== "Vendor" && accountType !== "Venue") {
    return NextResponse.json(
      { message: "A paid plan is not available for this account." },
      { status: 403 },
    );
  }
  if (session.user.emailVerified !== true) {
    return NextResponse.json(
      { message: "Verify your email before setting up a subscription." },
      { status: 403 },
    );
  }
  const plan = monthlyPlanFor(accountType as BillableAccount);
  const config = payFastConfig();
  const localAppUrl =
    process.env.NODE_ENV !== "production" && /^http:\/\/localhost(?::\d+)?$/i.test(config.appUrl);
  if (
    !plan ||
    !config.merchantId ||
    !config.merchantKey ||
    !config.passphrase ||
    (accountType === "Couple"
      ? !coupleCheckoutConfigured(config)
      : !/^https:\/\//i.test(config.appUrl) && !localAppUrl)
  ) {
    return NextResponse.json(
      { message: "Sandbox billing is not configured for this account type." },
      { status: 503 },
    );
  }

  const origin = new URL(config.appUrl).origin;
  const requestOrigin = request.headers.get("origin");
  if (requestOrigin) {
    try {
      if (new URL(requestOrigin).origin !== origin) {
        return NextResponse.json(
          { message: "Checkout must start from the Yes Planner site." },
          { status: 403 },
        );
      }
    } catch {
      return NextResponse.json(
        { message: "Checkout must start from the Yes Planner site." },
        { status: 403 },
      );
    }
  }

  await ensureMongoIndexes();
  const user = await mongoDb
    .collection("user")
    .findOne(
      { email: session.user.email },
      { projection: { _id: 1, email: 1, name: 1, createdAt: 1 } },
    );
  if (!user) return NextResponse.json({ message: "Account could not be found." }, { status: 404 });

  const userId = String(user._id);
  const now = new Date();
  const trialEndsAt = new Date(
    (user.createdAt instanceof Date ? user.createdAt : now).getTime() + 30 * DAY_MS,
  );
  const trialIsOpen = accountType !== "Couple" && trialEndsAt.getTime() > now.getTime();
  const planId = accountType === "Couple" ? "couple-ai" : `${accountType.toLowerCase()}-monthly`;
  const initialAmount = trialIsOpen ? "0.00" : plan.zarAmount;
  // PayFast uses a ZAR recurring amount. MCP may let eligible buyers choose a card currency at checkout.
  const firstBillingDate = trialIsOpen ? trialEndsAt : addOneMonth(now);
  const paymentId = createPaymentId();
  const subscriptions = mongoDb.collection("subscriptions");
  const existing = await subscriptions.findOne({ userId });
  if (existing?.status === "active" ||
    (accountType === "Couple" && existing?.status === "cancelled" &&
      existing.cancelAt instanceof Date && existing.cancelAt > now)) {
    return NextResponse.json(
      { message: "This account already has an active subscription." },
      { status: 409 },
    );
  }
  if (
    existing?.status === "checkout_pending" &&
    existing.checkoutExpiresAt instanceof Date &&
    existing.checkoutExpiresAt > now
  ) {
    return NextResponse.json(
      { message: "A PayFast checkout is already in progress for this account." },
      { status: 409 },
    );
  }

  try {
    await subscriptions.updateOne(
      {
        userId,
        ...(accountType === "Couple" ? {
          $nor: [{ status: "active" }, { status: "cancelled", cancelAt: { $gt: now } }],
        } : {}),
        $or: [
          { status: { $ne: "checkout_pending" } },
          { status: "checkout_pending", checkoutExpiresAt: { $lte: now } },
        ],
      },
      {
        $set: {
          userId,
          accountType,
          planId,
          status: "checkout_pending",
          checkoutPaymentId: paymentId,
          checkoutExpiresAt: new Date(now.getTime() + 20 * 60 * 1000),
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      return NextResponse.json(
        { message: "A PayFast checkout is already in progress for this account." },
        { status: 409 },
      );
    }
    throw error;
  }

  const returnPath = accountType === "Couple" ? "/settings?tab=billing&" : "/billing?";
  const fields: Record<string, string> = {
    merchant_id: config.merchantId,
    merchant_key: config.merchantKey,
    return_url: `${origin}${returnPath}result=success`,
    cancel_url: `${origin}${returnPath}result=cancelled`,
    notify_url: `${origin}/api/v1/billing/payfast/notify`,
    name_first: (user.name ?? "Yes Planner user").slice(0, 100),
    email_address: user.email,
    m_payment_id: paymentId,
    amount: initialAmount,
    item_name: accountType === "Couple" ? "Yes Planner Couple AI" : `Yes Planner ${accountType} monthly plan`,
    subscription_type: "1",
    billing_date: firstBillingDate.toISOString().slice(0, 10),
    recurring_amount: plan.zarAmount,
    frequency: "3",
    cycles: "0",
  };
  fields.signature = accountType === "Couple"
    ? payFastOrderedSignature(fields, config.passphrase)
    : payFastSignature(fields, config.passphrase);

  try {
    await mongoDb.collection("billingPayments").insertOne({
      paymentId,
      userId,
      accountType,
      planId,
      amount: plan.zarAmount,
      usdMonthlyPrice: plan.usdMonthlyPrice,
      initialAmount,
      currency: "ZAR",
      provider: "payfast-sandbox",
      status: "checkout-created",
      trialEndsAt,
      firstBillingDate,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    await subscriptions.updateOne(
      { userId, checkoutPaymentId: paymentId },
      {
        $set: {
          status: existing?.status ?? (trialIsOpen ? "trial" : "payment_required"),
          updatedAt: new Date(),
        },
        $unset: { checkoutPaymentId: "", checkoutExpiresAt: "" },
      },
    );
    throw error;
  }
  return NextResponse.json({
    action: config.baseUrl,
    fields,
    trialEndsAt: trialEndsAt.toISOString(),
    firstBillingDate: firstBillingDate.toISOString(),
  });
}
