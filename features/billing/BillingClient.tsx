"use client";

import { useEffect, useState } from "react";
import { Check, CreditCard, Sparkles } from "lucide-react";
import Link from "next/link";
import { ApiError, apiRequest } from "@/lib/api/client";
import { useLanguage } from "@/components/providers/LanguageProvider";

type BillingSummary = {
  accountType: string;
  eligible: boolean;
  configured?: boolean;
  payFastZarAmount?: string | null;
  priceAmount?: string | number | null;
  priceCurrency?: "USD";
  exchangeRate?: number | null;
  exchangeRateDate?: string | null;
  quoteAvailable?: boolean;
  accessUntil?: string | null;
  trialEndsAt?: string;
  trialDaysRemaining?: number;
  subscriptionStatus?: string;
  checkoutPending?: boolean;
  checkoutExpiresAt?: string | null;
  coupleAiAvailable?: boolean;
  planName?: string;
  subscriptionCurrency?: string;
  subscriptionAmount?: string | number | null;
  nextBillingDate?: string | null;
  cancelAt?: string | null;
  paymentStatus?: string;
  canCancel?: boolean;
};

type BillingAccountType = "Couple" | "Vendor" | "Venue";

export function BillingClient({
  accountType,
  embedded = false,
}: {
  accountType: BillingAccountType;
  embedded?: boolean;
}) {
  const { language, text } = useLanguage();
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [checkout, setCheckout] = useState<{
    action: string;
    fields: Record<string, string>;
    quote: {
      usdMonthlyPrice: string;
      zarMonthlyAmount: string;
      exchangeRate: number;
      exchangeRateDate: string;
      firstBillingDate: string;
    };
    checkoutExpiresAt?: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);

  useEffect(() => {
    apiRequest<BillingSummary>("/api/v1/billing/checkout")
      .then(setSummary)
      .catch((e: Error) => setError(e.message));
  }, [accountType]);

  const pending = Boolean(
    summary?.checkoutPending || summary?.subscriptionStatus === "checkout_pending",
  );
  const paymentGrace = summary?.subscriptionStatus === "payment_grace";
  const paymentNeedsAttention = paymentGrace || summary?.subscriptionStatus === "past_due";
  useEffect(() => {
    if (!pending) return;
    const controller = new AbortController();
    let checking = false;
    async function refreshPendingPayment() {
      if (checking || document.visibilityState !== "visible") return;
      checking = true;
      try {
        const result = await apiRequest<BillingSummary>("/api/v1/billing/checkout", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setSummary(result);
        if (!result.checkoutPending && result.subscriptionStatus !== "checkout_pending")
          setCheckout(null);
      } catch {
        // A failed status check must not create a replacement checkout.
      } finally {
        checking = false;
      }
    }
    const timer = window.setInterval(() => void refreshPendingPayment(), 5_000);
    document.addEventListener("visibilitychange", refreshPendingPayment);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshPendingPayment);
    };
  }, [pending]);

  async function checkPaymentStatus() {
    setCheckingPayment(true);
    setError("");
    try {
      const result = await apiRequest<BillingSummary>("/api/v1/billing/checkout", {
        cache: "no-store",
      });
      setSummary(result);
      if (!result.checkoutPending && result.subscriptionStatus !== "checkout_pending")
        setCheckout(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : text("Could not check payment status."));
    } finally {
      setCheckingPayment(false);
    }
  }

  async function beginCheckout() {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest<{
        action: string;
        fields: Record<string, string>;
        quote: {
          usdMonthlyPrice: string;
          zarMonthlyAmount: string;
          exchangeRate: number;
          exchangeRateDate: string;
          firstBillingDate: string;
        };
        checkoutExpiresAt: string;
      }>("/api/v1/billing/checkout", { method: "POST" });
      setCheckout(result);
      setSummary((current) =>
        current
          ? {
              ...current,
              subscriptionStatus:
                current.trialDaysRemaining && current.trialDaysRemaining > 0
                  ? "trial"
                  : "checkout_pending",
              checkoutPending: true,
              checkoutExpiresAt: result.checkoutExpiresAt,
            }
          : current,
      );
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        try {
          setSummary(
            await apiRequest<BillingSummary>("/api/v1/billing/checkout", { cache: "no-store" }),
          );
        } catch {
          setError(text("Could not check payment status."));
        }
      } else {
        setError(e instanceof Error ? e.message : text("Could not start sandbox checkout."));
      }
    } finally {
      setLoading(false);
    }
  }

  async function cancelSubscription() {
    if (
      !window.confirm(
        text(
          "Cancel the recurring payment? Access remains available until the end of the current paid period.",
        ),
      )
    )
      return;
    setCancelling(true);
    setError("");
    try {
      const result = await apiRequest<{ status: string; accessUntil: string }>(
        "/api/v1/billing/subscription",
        { method: "POST" },
      );
      setSummary((current) =>
        current
          ? {
              ...current,
              subscriptionStatus: result.status,
              cancelAt: result.accessUntil,
              canCancel: false,
            }
          : current,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : text("The subscription could not be cancelled."));
    } finally {
      setCancelling(false);
    }
  }

  const isCouple = accountType === "Couple";
  const active = summary?.subscriptionStatus === "active";
  const trialWindowOpen = Boolean(
    summary?.trialEndsAt && Date.parse(summary.trialEndsAt) > Date.now(),
  );
  const onTrial =
    !isCouple && (summary?.subscriptionStatus === "trial" || (pending && trialWindowOpen));
  const cancelled = summary?.subscriptionStatus === "cancelled";
  const pendingExpired = Boolean(
    summary?.checkoutExpiresAt && Date.parse(summary.checkoutExpiresAt) <= Date.now(),
  );
  const paidUntil =
    cancelled && summary.cancelAt && Date.parse(summary.cancelAt) > Date.now()
      ? summary.cancelAt
      : null;
  const statusLabel = active
    ? "Active"
    : paymentGrace
      ? "Payment issue — grace period"
      : paymentNeedsAttention
        ? "Payment needs attention"
        : onTrial
          ? "Trial"
          : pending
            ? "Awaiting PayFast confirmation"
            : cancelled
              ? "Cancelled"
              : summary?.subscriptionStatus === "payment_required"
                ? "Subscription required"
                : summary
                  ? "Not active"
                  : error
                    ? "Status unavailable"
                    : "Checking subscription status...";
  const title = isCouple ? "Couple AI" : "Plans and payments";
  const description = isCouple
    ? "Get help with your wedding budget, tasks and planning questions."
    : "Your business account includes a 30-day trial, followed by a monthly subscription.";
  const monthlyAmount =
    summary?.priceAmount ?? summary?.subscriptionAmount ?? summary?.payFastZarAmount;
  const currency = "$";
  const canSubscribe =
    summary &&
    (isCouple || summary.eligible) &&
    !active &&
    !paidUntil &&
    !pending &&
    !paymentNeedsAttention;
  const Wrapper = embedded ? "div" : "main";
  const Heading = embedded ? "h2" : "h1";

  return (
    <Wrapper className="dashboard-stack">
      <section
        aria-labelledby="billing-plan-heading"
        className={embedded ? "grid gap-5" : "panel grid gap-5"}
      >
        <header className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
          <div>
            {!embedded ? <p className="eyebrow">{text("Billing")}</p> : null}
            <Heading id="billing-plan-heading" className="flex items-center gap-2 text-2xl">
              {isCouple ? (
                <Sparkles aria-hidden="true" size={20} />
              ) : (
                <CreditCard aria-hidden="true" size={20} />
              )}
              {text(title)}
            </Heading>
            <p className="mt-2 text-sm text-yes-muted">{text(description)}</p>
          </div>
          <span
            role="status"
            className={
              active
                ? "rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800"
                : "rounded-full bg-yes-line/40 px-3 py-1 text-xs font-semibold text-yes-muted"
            }
          >
            {text(statusLabel)}
          </span>
        </header>
        <div className="grid gap-3 border-t border-yes-line pt-4 text-sm">
          {!isCouple ? (
            <div className="grid gap-2">
              <div>
                <p className="eyebrow">{text("Why choose Yes Planner")}</p>
                <h3 className="mt-1 font-serif text-xl">
                  {text("Get discovered. Build lasting client relationships.")}
                </h3>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {[
                  "Be discovered by couples looking for your services",
                  "Showcase your services, location, pricing and portfolio in one polished profile",
                  "Receive work requests directly from interested couples",
                  "Move accepted requests into shared wedding workspaces",
                  "Keep conversations moving with in-app messaging",
                  "Work smarter with Sapphire, included in your plan",
                ].map((benefit) => (
                  <li className="flex items-start gap-2" key={benefit}>
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-yes-primary"
                      size={16}
                    />
                    <span>{text(benefit)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {monthlyAmount != null ? (
            <p className="font-semibold">
              {currency}
              {monthlyAmount} {text("per month")}
            </p>
          ) : null}
          {summary?.priceCurrency === "USD" && summary.payFastZarAmount ? (
            <p className="text-yes-muted">
              {text("PayFast charges")} R{summary.payFastZarAmount} {text("per month")}.
            </p>
          ) : null}
          {!summary?.quoteAvailable && !summary?.subscriptionAmount && summary ? (
            <p role="alert" className="text-yes-muted">
              {text(
                "The latest rand price is unavailable. Retry the billing status check before starting checkout.",
              )}
            </p>
          ) : null}
          {!isCouple && !active && (summary?.trialDaysRemaining ?? 0) > 0 ? (
            <p className="text-yes-muted">
              {text("Trial days remaining")}: {summary?.trialDaysRemaining}
            </p>
          ) : null}
          {active && summary.nextBillingDate ? (
            <p>
              {text("Next billing date")}:{" "}
              {new Date(summary.nextBillingDate).toLocaleDateString(language)}
            </p>
          ) : null}
          {(active || paymentGrace) && summary.canCancel ? (
            <button
              className="button button-secondary w-fit"
              disabled={cancelling}
              onClick={() => void cancelSubscription()}
              type="button"
            >
              {text(cancelling ? "Cancelling." : "Cancel subscription")}
            </button>
          ) : null}
          {paidUntil ? (
            <p className="text-yes-muted">
              {text("Cancelled. Access remains available until")}:{" "}
              {new Date(paidUntil).toLocaleDateString(language)}.
            </p>
          ) : null}
          {paymentGrace && summary.accessUntil ? (
            <p className="text-yes-muted">
              {text(
                "A payment failed. Access remains during the seven-day payment grace period, until",
              )}
              : {new Date(summary.accessUntil).toLocaleDateString(language)}.{" "}
              <Link className="underline underline-offset-4" href="/support">
                {text("Contact support")}
              </Link>
              .
            </p>
          ) : null}
          {paymentNeedsAttention && !paymentGrace ? (
            <p className="text-yes-muted">
              {text(
                "Billing access is paused. Contact support to review the subscription before starting another checkout.",
              )}{" "}
              <Link className="underline underline-offset-4" href="/support">
                {text("Contact support")}
              </Link>
              .
            </p>
          ) : null}
          {pending ? (
            <div className="grid justify-items-start gap-2">
              <p className="text-yes-muted">
                {text(
                  onTrial
                    ? "Your trial is active. PayFast has not confirmed the subscription setup yet."
                    : "Payment is not confirmed yet. If you paid, check again shortly.",
                )}
              </p>
              <button
                className="button button-secondary"
                disabled={checkingPayment}
                onClick={() => void checkPaymentStatus()}
                type="button"
              >
                {text(checkingPayment ? "Checking payment status…" : "Check payment status")}
              </button>
              {pendingExpired ? (
                <p className="text-yes-muted">
                  {text(
                    "Still unresolved? Contact support before retrying to avoid a duplicate payment.",
                  )}{" "}
                  <Link className="underline underline-offset-4" href="/support">
                    {text("Contact support")}
                  </Link>
                  .
                </p>
              ) : null}
            </div>
          ) : null}
          {canSubscribe && !checkout ? (
            <div className="grid gap-2">
              <button
                className="button button-primary w-fit"
                disabled={loading || !summary.configured || !summary.quoteAvailable}
                aria-describedby={
                  summary.configured && summary.quoteAvailable
                    ? undefined
                    : "billing-checkout-unavailable"
                }
                onClick={() => void beginCheckout()}
                type="button"
              >
                <CreditCard aria-hidden="true" size={16} />
                {text(loading ? "Preparing checkout." : "Review rand amount")}
              </button>
              {!summary.configured || !summary.quoteAvailable ? (
                <p id="billing-checkout-unavailable" className="text-yes-muted">
                  {!summary.configured
                    ? text("PayFast sandbox checkout is not configured yet.")
                    : text("The latest rand price is unavailable. Please retry shortly.")}
                </p>
              ) : null}
            </div>
          ) : null}
          {error ? <p role="alert">{error}</p> : null}
        </div>
      </section>
      {checkout ? (
        <form
          id="payfast-sandbox-form"
          action={checkout.action}
          method="post"
          className="panel grid gap-3"
        >
          <p className="font-semibold">
            {text("You are authorising a recurring charge of")} R{checkout.quote.zarMonthlyAmount}{" "}
            {text("per month in ZAR")}
            {onTrial && summary?.trialEndsAt
              ? ` ${text("starting after your 30-day trial on")} ${new Date(summary.trialEndsAt).toLocaleDateString(language)}`
              : ""}
            .
          </p>
          <p className="text-sm text-yes-muted">
            {text("Your plan price is")} ${checkout.quote.usdMonthlyPrice} {text("per month")}{" "}
            {text(
              "The displayed USD price is a reference. This rand amount is fixed for this subscription mandate, based on the USD/ZAR reference rate dated",
            )}{" "}
            {checkout.quote.exchangeRateDate}.
          </p>
          <button className="button button-primary w-fit" type="submit">
            {text("Continue to PayFast sandbox")}
          </button>
          {Object.entries(checkout.fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
        </form>
      ) : null}
    </Wrapper>
  );
}
