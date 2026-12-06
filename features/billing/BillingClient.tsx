"use client";

import { useEffect, useRef, useState } from "react";
import { CreditCard, Sparkles } from "lucide-react";
import Link from "next/link";
import { ApiError, apiRequest } from "@/lib/api/client";
import { useLanguage } from "@/components/providers/LanguageProvider";

type BillingSummary = {
  accountType: string;
  eligible: boolean;
  configured?: boolean;
  payFastZarAmount?: string | null;
  trialEndsAt?: string;
  trialDaysRemaining?: number;
  subscriptionStatus?: string;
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

export function BillingClient({ accountType, embedded = false }: { accountType: BillingAccountType; embedded?: boolean }) {
  const { language, text } = useLanguage();
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [checkout, setCheckout] = useState<{
    action: string;
    fields: Record<string, string>;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    apiRequest<BillingSummary>("/api/v1/billing/checkout")
      .then(setSummary)
      .catch((e: Error) => setError(e.message));
  }, [accountType]);

  useEffect(() => {
    if (checkout) formRef.current?.requestSubmit();
  }, [checkout]);

  const pending = summary?.subscriptionStatus === "checkout_pending";
  useEffect(() => {
    if (accountType !== "Couple" || !pending) return;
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
        if (result.subscriptionStatus !== "checkout_pending") setCheckout(null);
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
  }, [accountType, pending]);

  async function beginCheckout() {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest<{ action: string; fields: Record<string, string> }>(
        "/api/v1/billing/checkout",
        { method: "POST" },
      );
      setCheckout(result);
      if (accountType === "Couple") {
        setSummary((current) => current ? { ...current, subscriptionStatus: "checkout_pending" } : current);
      }
    } catch (e) {
      if (accountType === "Couple" && e instanceof ApiError && e.status === 409) {
        try {
          setSummary(await apiRequest<BillingSummary>("/api/v1/billing/checkout", { cache: "no-store" }));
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
    if (!window.confirm(text("Cancel the recurring payment? Access remains available until the end of the current paid period."))) return;
    setCancelling(true);
    setError("");
    try {
      const result = await apiRequest<{ status: string; accessUntil: string }>("/api/v1/billing/subscription", { method: "POST" });
      setSummary((current) => current ? { ...current, subscriptionStatus: result.status, cancelAt: result.accessUntil, canCancel: false } : current);
    } catch (e) {
      setError(e instanceof Error ? e.message : text("The subscription could not be cancelled."));
    } finally {
      setCancelling(false);
    }
  }

  const isCouple = accountType === "Couple";
  const active = summary?.subscriptionStatus === "active";
  const onTrial = !isCouple && summary?.subscriptionStatus === "trial";
  const cancelled = summary?.subscriptionStatus === "cancelled";
  const paidUntil = cancelled && summary.cancelAt && Date.parse(summary.cancelAt) > Date.now()
    ? summary.cancelAt : null;
  const statusLabel = active ? "Active" : pending ? "Payment pending" : onTrial ? "Trial" :
    paidUntil ? "Cancelled" : summary ? "Not active" :
    error ? "Status unavailable" : "Checking subscription status...";
  const title = isCouple ? "Couple AI" : "Plans and payments";
  const description = isCouple
    ? "Get help with your wedding budget, tasks and planning questions."
    : "Your business account includes a 30-day trial, followed by a monthly subscription.";
  const monthlyAmount = active ? summary.subscriptionAmount : summary?.payFastZarAmount;
  const currency = active && !isCouple && summary.subscriptionCurrency !== "ZAR" ? "$" : "R";
  const canSubscribe = summary && (isCouple || summary.eligible) && !active && !paidUntil && !pending;
  const Wrapper = embedded ? "div" : "main";
  const Heading = embedded ? "h2" : "h1";

  return (
    <Wrapper className="dashboard-stack">
      <section aria-labelledby="billing-plan-heading" className={embedded ? "grid gap-5" : "panel grid gap-5"}>
        <header className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
          <div>
            {!embedded ? <p className="eyebrow">{text("Billing")}</p> : null}
            <Heading id="billing-plan-heading" className="flex items-center gap-2 text-2xl">
              {isCouple ? <Sparkles aria-hidden="true" size={20} /> : <CreditCard aria-hidden="true" size={20} />}
              {text(title)}
            </Heading>
            <p className="mt-2 text-sm text-yes-muted">{text(description)}</p>
          </div>
          <span role="status" className={active
            ? "rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800"
            : "rounded-full bg-yes-line/40 px-3 py-1 text-xs font-semibold text-yes-muted"}>
            {text(statusLabel)}
          </span>
        </header>
        <div className="grid gap-3 border-t border-yes-line pt-4 text-sm">
          {monthlyAmount != null ? (
            <p className="font-semibold">{currency}{monthlyAmount} {text("per month")}</p>
          ) : null}
          {!isCouple && !active && (summary?.trialDaysRemaining ?? 0) > 0 ? (
            <p className="text-yes-muted">{text("Trial days remaining")}: {summary?.trialDaysRemaining}</p>
          ) : null}
          {active && summary.nextBillingDate ? (
            <p>{text("Next billing date")}: {new Date(summary.nextBillingDate).toLocaleDateString(language)}</p>
          ) : null}
          {active && summary.canCancel ? (
            <button className="button button-secondary w-fit" disabled={cancelling} onClick={() => void cancelSubscription()} type="button">
              {text(cancelling ? "Cancelling." : "Cancel subscription")}
            </button>
          ) : null}
          {paidUntil ? (
            <p className="text-yes-muted">{text("Cancelled. Access remains available until")}: {new Date(paidUntil).toLocaleDateString(language)}.</p>
          ) : null}
          {isCouple && pending ? (
            <p className="text-yes-muted">{text("This page updates automatically.")}</p>
          ) : null}
          {canSubscribe ? (
            <div className="grid gap-2">
              <button
                className="button button-primary w-fit"
                disabled={loading || !summary.configured}
                aria-describedby={summary.configured ? undefined : "billing-checkout-unavailable"}
                onClick={() => void beginCheckout()}
                type="button"
              >
                <CreditCard aria-hidden="true" size={16} />
                {text(loading ? "Preparing checkout." : isCouple ? "Subscribe with PayFast" : "Continue to PayFast sandbox")}
              </button>
              {!summary.configured ? (
                <p id="billing-checkout-unavailable" className="text-yes-muted">
                  {text("PayFast sandbox checkout is not configured yet.")}
                </p>
              ) : null}
            </div>
          ) : null}
          {!isCouple ? (
            <Link className="w-fit font-medium underline underline-offset-4" href="/assistant">
              {text("Explore the AI assistant")} →
            </Link>
          ) : null}
          {error ? <p role="alert">{error}</p> : null}
        </div>
      </section>
      {checkout ? (
        <form ref={formRef} id="payfast-sandbox-form" action={checkout.action} method="post">
          {Object.entries(checkout.fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <button className="button button-primary" type="submit">
            {text("Open PayFast sandbox")}
          </button>
        </form>
      ) : null}
    </Wrapper>
  );
}
