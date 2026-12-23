import { NextResponse } from "next/server";
import { getCountries } from "libphonenumber-js";
import { getAuthorizedSession } from "@/lib/auth/session";
import {
  addOneMonth,
  createPaymentId,
  displayedPlanFor,
  getUsdZarQuote,
  monthlyPlanFor,
  payFastConfig,
  payFastOrderedSignature,
  payFastModeAllowed,
  subscriptionTaxForCountry,
  zarMonthlyAmountFromUsd,
  type BillableAccount,
} from "@/lib/billing/payfast";
import { ensureMongoIndexes, mongoDb } from "@/lib/mongodb";
import { businessTrialBlocksCheckout, resolveBusinessPlanAccess } from "@/lib/billing/access-rules";

const DAY_MS = 24 * 60 * 60 * 1000;

function coupleCheckoutConfigured(config: ReturnType<typeof payFastConfig>) {
  try {
    const url = new URL(config.appUrl);
    return Boolean(payFastModeAllowed(config.mode) && monthlyPlanFor("Couple") && config.merchantId && config.merchantKey && config.passphrase &&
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
      .findOne({ email: session.user.email.toLowerCase() }, { projection: { _id: 1, createdAt: 1, billingCountryCode: 1 } }),
    Promise.resolve(payFastConfig()),
  ]);
  const subscription = user
    ? await mongoDb.collection("subscriptions").findOne({ userId: String(user._id) })
    : null;
  const expectedPlanId = accountType === "Couple" ? "couple-ai" : `${accountType.toLowerCase()}-monthly`;
  const currentMandate = Boolean(
    subscription?.planId === expectedPlanId &&
    subscription?.amount && (
      subscription.status === "active" || subscription.status === "past_due" ||
      (subscription.status === "cancelled" && subscription.cancelAt instanceof Date && subscription.cancelAt > new Date())
    ),
  );
  const quote = currentMandate || subscription?.status === "checkout_pending"
    ? null
    : await getUsdZarQuote().catch(() => null);
  const displayPlan = displayedPlanFor(accountType);
  const plan = monthlyPlanFor(accountType);
  const quoteNetAmount = quote ? zarMonthlyAmountFromUsd(plan.usdMonthlyPrice, quote.rate) : null;
  const storedBillingCountry = typeof user?.billingCountryCode === "string"
    ? user.billingCountryCode.toUpperCase()
    : "";
  const requestedBillingCountry = new URL(request.url).searchParams.get("billingCountryCode")?.trim().toUpperCase();
  const quoteCountry = requestedBillingCountry ?? storedBillingCountry;
  const billingCountryCode = getCountries().includes(quoteCountry as ReturnType<typeof getCountries>[number])
    ? quoteCountry
    : "";
  const quoteTax = quoteNetAmount
    ? subscriptionTaxForCountry(billingCountryCode, quoteNetAmount)
    : null;
  const quoteAmount = quoteTax?.grossAmount ?? null;
  const planAccess = resolveBusinessPlanAccess({
    accountType,
    createdAt: user?.createdAt,
    subscription: subscription
      ? {
          accountType: subscription.accountType,
          planId: subscription.planId,
          status: subscription.status,
          cancelAt: subscription.cancelAt,
          pastDueAt: subscription.pastDueAt,
          updatedAt: subscription.updatedAt,
          nextBillingDate: subscription.nextBillingDate,
        }
      : null,
  });
  if (accountType === "Couple") {
    const couplePlan = subscription?.planId === "couple-ai" ? subscription : null;
    const activeCouplePlan = couplePlan?.status === "active" && planAccess.reason === "active";
    const pending = couplePlan?.status === "checkout_pending";
    const cancelled = couplePlan?.status === "cancelled";
    const inPaymentGrace = couplePlan?.status === "past_due" && planAccess.reason === "payment-grace";
    const activeNeedsReconciliation = couplePlan?.status === "active" && planAccess.reason === "payment-required";
    return NextResponse.json({
      accountType,
      eligible: true,
      configured: coupleCheckoutConfigured(config),
      billingCountryCode,
      coupleAiAvailable: activeCouplePlan || inPaymentGrace || Boolean(cancelled && couplePlan?.cancelAt instanceof Date && couplePlan.cancelAt > new Date()),
      payFastZarAmount: currentMandate ? couplePlan?.amount ?? null : quoteAmount,
      quoteNetAmount: currentMandate ? couplePlan?.netAmount ?? null : quoteTax?.netAmount ?? null,
      quoteVatAmount: currentMandate ? couplePlan?.vatAmount ?? null : quoteTax?.vatAmount ?? null,
      quoteVatRate: currentMandate ? couplePlan?.vatRate ?? null : quoteTax?.vatRate ?? null,
      priceAmount: displayPlan.amount,
      priceCurrency: "USD",
      exchangeRate: currentMandate ? couplePlan?.exchangeRate ?? null : quote?.rate ?? null,
      exchangeRateDate: currentMandate ? couplePlan?.exchangeRateDate ?? null : quote?.rateDate ?? null,
      quoteAvailable: currentMandate || Boolean(quote),
      subscriptionAmount: couplePlan?.amount ?? null,
      subscriptionNetAmount: couplePlan?.netAmount ?? null,
      subscriptionVatAmount: couplePlan?.vatAmount ?? null,
      subscriptionVatRate: couplePlan?.vatRate ?? null,

      subscriptionStatus: activeCouplePlan ? "active" : inPaymentGrace ? "payment_grace" : activeNeedsReconciliation ? "past_due" : pending ? "checkout_pending" : cancelled ? "cancelled" : "not_subscribed",
      checkoutPending: pending,
      checkoutReference: pending && typeof couplePlan?.checkoutPaymentId === "string" ? couplePlan.checkoutPaymentId : null,
      checkoutExpiresAt: pending && couplePlan?.checkoutExpiresAt instanceof Date
        ? couplePlan.checkoutExpiresAt.toISOString()
        : null,
      cancelAt: couplePlan?.cancelAt instanceof Date ? couplePlan.cancelAt.toISOString() : null,
      canCancel: (activeCouplePlan || inPaymentGrace || activeNeedsReconciliation) && couplePlan?.provider === config.provider && Boolean(couplePlan.providerSubscriptionId),
      accessUntil: inPaymentGrace ? planAccess.accessUntil?.toISOString() ?? null : null,
      planName: "Couple AI",
      nextBillingDate: subscription?.nextBillingDate instanceof Date
        ? subscription.nextBillingDate.toISOString()
        : null,
      paymentStatus: subscription?.status ?? "not_subscribed",
    });
  }
  const createdAt = user?.createdAt instanceof Date ? user.createdAt : new Date();
  const trialEndsAt = new Date(createdAt.getTime() + 30 * DAY_MS);
  const isInPaymentGrace = planAccess.reason === "payment-grace";
  const checkoutPending = subscription?.status === "checkout_pending";
  const subscriptionStatus = planAccess.reason === "trial"
    ? "trial"
    : isInPaymentGrace
    ? "payment_grace"
    : planAccess.reason === "payment-required" && subscription?.status === "active"
      ? "past_due"
    : subscription?.status ?? (trialEndsAt.getTime() > Date.now() ? "trial" : "payment_required");
  return NextResponse.json({
    accountType,
    eligible: true,
    billingCountryCode,
    configured: Boolean(
      payFastModeAllowed(config.mode) && plan && config.merchantId && config.merchantKey && config.passphrase && config.appUrl,
    ),
    usdMonthlyPrice: plan.usdMonthlyPrice,
    priceAmount: displayPlan.amount,
    priceCurrency: "USD",
    payFastZarAmount: currentMandate ? subscription?.amount ?? null : quoteAmount,
    quoteNetAmount: currentMandate ? subscription?.netAmount ?? null : quoteTax?.netAmount ?? null,
    quoteVatAmount: currentMandate ? subscription?.vatAmount ?? null : quoteTax?.vatAmount ?? null,
    quoteVatRate: currentMandate ? subscription?.vatRate ?? null : quoteTax?.vatRate ?? null,
    exchangeRate: currentMandate ? subscription?.exchangeRate ?? null : quote?.rate ?? null,
    exchangeRateDate: currentMandate ? subscription?.exchangeRateDate ?? null : quote?.rateDate ?? null,
    quoteAvailable: currentMandate || Boolean(quote),
    trialEndsAt: trialEndsAt.toISOString(),
    trialDaysRemaining: Math.max(0, Math.ceil((trialEndsAt.getTime() - Date.now()) / DAY_MS)),
    subscriptionStatus,
    checkoutPending,
    checkoutReference: checkoutPending && typeof subscription?.checkoutPaymentId === "string" ? subscription.checkoutPaymentId : null,
    checkoutExpiresAt: checkoutPending && subscription?.checkoutExpiresAt instanceof Date
      ? subscription.checkoutExpiresAt.toISOString()
      : null,
    planName: subscription?.planId === "couple-ai" ? "Couple AI" : `${accountType} monthly plan`,
    subscriptionCurrency: subscription?.currency ?? "ZAR",
    subscriptionAmount: subscription?.amount ?? null,
    subscriptionNetAmount: subscription?.netAmount ?? null,
    subscriptionVatAmount: subscription?.vatAmount ?? null,
    subscriptionVatRate: subscription?.vatRate ?? null,
    nextBillingDate: subscription?.nextBillingDate instanceof Date
      ? subscription.nextBillingDate.toISOString()
      : null,
    cancelAt: subscription?.cancelAt instanceof Date ? subscription.cancelAt.toISOString() : null,
    paymentStatus: subscription?.status ?? (trialEndsAt.getTime() > Date.now() ? "trial" : "payment_required"),
    canCancel: (subscription?.status === "active" || subscription?.status === "past_due") && subscription?.provider === config.provider && Boolean(subscription?.providerSubscriptionId),
    accessUntil: isInPaymentGrace ? planAccess.accessUntil?.toISOString() ?? null : null,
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
  const requestBody = await request.json().catch(() => null) as { billingCountryCode?: unknown; expectedRecurringAmount?: unknown; expectedInitialAmount?: unknown } | null;
  const billingCountryCode = typeof requestBody?.billingCountryCode === "string"
    ? requestBody.billingCountryCode.trim().toUpperCase()
    : "";
  if (billingCountryCode && !getCountries().includes(billingCountryCode as ReturnType<typeof getCountries>[number])) {
    return NextResponse.json({ message: "Choose a valid billing country before continuing." }, { status: 400 });
  }
  const plan = monthlyPlanFor(accountType as BillableAccount);
  const config = payFastConfig();
  const localAppUrl =
    process.env.NODE_ENV !== "production" && /^http:\/\/localhost(?::\d+)?$/i.test(config.appUrl);
  if (
    !plan ||
    !payFastModeAllowed(config.mode) ||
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

  const quote = await getUsdZarQuote().catch(() => null);
  if (!quote) {
    return NextResponse.json(
      { message: "The current USD-to-rand rate is unavailable. Please try again shortly." },
      { status: 503 },
    );
  }
  const netZarAmount = zarMonthlyAmountFromUsd(plan.usdMonthlyPrice, quote.rate);
  const tax = subscriptionTaxForCountry(billingCountryCode, netZarAmount);
  const zarAmount = tax.grossAmount;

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
  const trialIsOpen = businessTrialBlocksCheckout(accountType, trialEndsAt, now.getTime());
  const planId = accountType === "Couple" ? "couple-ai" : `${accountType.toLowerCase()}-monthly`;
  // A business trial does not require a card or a mandate before its expiry.
  if (trialIsOpen) {
    return NextResponse.json({ message: "Your free trial is still active. No payment is required until it ends." }, { status: 409 });
  }
  const initialAmount = zarAmount;
  if (
    (requestBody?.expectedRecurringAmount !== undefined || requestBody?.expectedInitialAmount !== undefined) &&
    (requestBody?.expectedRecurringAmount !== zarAmount || requestBody?.expectedInitialAmount !== initialAmount)
  ) {
    return NextResponse.json(
      { message: "The payment total changed. Review the updated amount before continuing." },
      { status: 409 },
    );
  }
  // PayFast mandates use one fixed ZAR amount; record the USD/ZAR reference rate used to set it.
  const firstBillingDate = addOneMonth(now);
  const paymentId = createPaymentId();
  const checkoutExpiresAt = new Date(now.getTime() + 20 * 60 * 1000);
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
  if (existing?.status === "checkout_pending") {
    return NextResponse.json(
      { message: "A PayFast checkout is still awaiting confirmation. Check its status before trying again." },
      { status: 409 },
    );
  }

  await mongoDb.collection("user").updateOne(
    { _id: user._id },
    { $set: { ...(billingCountryCode ? { billingCountryCode } : {}), updatedAt: new Date() } },
  );

  try {
    await subscriptions.updateOne(
      {
        userId,
        ...(accountType === "Couple" ? {
          $nor: [{ status: "active" }, { status: "cancelled", cancelAt: { $gt: now } }],
        } : {}),
        $or: [
          { status: { $ne: "checkout_pending" } },
        ],
      },
      {
        $set: {
          userId,
          accountType,
          planId,
          status: "checkout_pending",
          checkoutPaymentId: paymentId,
          checkoutExpiresAt,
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
    recurring_amount: zarAmount,
    frequency: "3",
    cycles: "0",
  };
  // All hosted checkout forms must sign in the submitted field order, including Vendor and Venue trials.
  fields.signature = payFastOrderedSignature(fields, config.passphrase);

  try {
    await mongoDb.collection("billingPayments").insertOne({
      paymentId,
      userId,
      accountType,
      planId,
      amount: zarAmount,
      netAmount: tax.netAmount,
      vatAmount: tax.vatAmount,
      vatRate: tax.vatRate,
      billingCountryCode,
      usdMonthlyPrice: plan.usdMonthlyPrice,
      exchangeRate: quote.rate,
      exchangeRateDate: quote.rateDate,
      exchangeRateSource: quote.source,
      exchangeRateLockedAt: now,
      initialAmount,
      currency: "ZAR",
      provider: config.provider,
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
    quote: {
      usdMonthlyPrice: plan.usdMonthlyPrice,
      netZarAmount: tax.netAmount,
      vatAmount: tax.vatAmount,
      vatRate: tax.vatRate,
      zarMonthlyAmount: zarAmount,
      billingCountryCode,
      exchangeRate: quote.rate,
      exchangeRateDate: quote.rateDate,
      exchangeRateSource: quote.source,
      lockedForMandate: true,
      firstBillingDate: firstBillingDate.toISOString(),
    },
    trialEndsAt: trialEndsAt.toISOString(),
    checkoutExpiresAt: checkoutExpiresAt.toISOString(),
    firstBillingDate: firstBillingDate.toISOString(),
  });
}
