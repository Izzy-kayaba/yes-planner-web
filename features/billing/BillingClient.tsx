"use client";

import { useEffect, useState } from "react";
import { Check, CreditCard, FileText, Sparkles } from "lucide-react";
import Link from "next/link";
import { ApiError, apiRequest } from "@/lib/api/client";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { countryOptions } from "@/lib/countries";

type BillingSummary = {
  accountType: string;
  eligible: boolean;
  configured?: boolean;
  payFastZarAmount?: string | null;
  quoteNetAmount?: string | null;
  quoteVatAmount?: string | null;
  quoteVatRate?: number | null;
  billingCountryCode?: string;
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
  checkoutReference?: string | null;
  coupleAiAvailable?: boolean;
  planName?: string;
  subscriptionCurrency?: string;
  subscriptionAmount?: string | number | null;
  subscriptionNetAmount?: string | number | null;
  subscriptionVatAmount?: string | number | null;
  subscriptionVatRate?: number | null;
  nextBillingDate?: string | null;
  cancelAt?: string | null;
  paymentStatus?: string;
  canCancel?: boolean;
};

type BillingAccountType = "Couple" | "Vendor" | "Venue";
type BillingInvoice = {
  invoiceId: string;
  invoiceNumber: string;
  issuedAt: string | null;
  description: string;
  amount: number;
  currency: string;
  ready: boolean;
};

export function BillingClient({
  accountType,
  embedded = false,
}: {
  accountType: BillingAccountType;
  embedded?: boolean;
}) {
  const { language, text } = useLanguage();
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState("");
  const [billingCountryCode, setBillingCountryCode] = useState("");
  const [editingBillingCountry, setEditingBillingCountry] = useState(false);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);
  const [invoicesLoading, setInvoicesLoading] = useState(true);
  const [invoicesError, setInvoicesError] = useState(false);
  const [invoiceSetupRequired, setInvoiceSetupRequired] = useState(false);
  const [fullInvoiceDetailsRequired, setFullInvoiceDetailsRequired] = useState(false);

  useEffect(() => {
    apiRequest<BillingSummary>("/api/v1/billing/checkout")
      .then((result) => {
        setSummary(result);
        setBillingCountryCode(result.billingCountryCode ?? "");
        setEditingBillingCountry(false);
      })
      .catch((e: Error) => setError(e.message));
  }, [accountType]);

  useEffect(() => {
    apiRequest<{
      invoices: BillingInvoice[];
      setupRequired: boolean;
      fullInvoiceDetailsRequired: boolean;
    }>("/api/v1/billing/invoices")
      .then((result) => {
        setInvoices(result.invoices);
        setInvoiceSetupRequired(result.setupRequired);
        setFullInvoiceDetailsRequired(result.fullInvoiceDetailsRequired);
      })
      .catch(() => setInvoicesError(true))
      .finally(() => setInvoicesLoading(false));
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

  async function recoverExpiredCheckout() {
    setCheckingPayment(true);
    setRecoveryMessage("");
    try {
      const result = await apiRequest<{ status: string }>("/api/v1/billing/checkout/recover", {
        method: "POST",
      });
      const latest = await apiRequest<BillingSummary>("/api/v1/billing/checkout", { cache: "no-store" });
      setSummary(latest);
      setRecoveryMessage(result.status === "released"
        ? "Previous checkout confirmed closed. You may start a new checkout."
        : latest.checkoutPending
          ? "PayFast has not confirmed that the previous checkout is closed. Please contact support using the checkout reference below."
          : "");
    } catch {
      setRecoveryMessage("Could not reconcile the checkout. Your payment status has not been reset.");
    } finally {
      setCheckingPayment(false);
    }
  }

  async function checkPaymentStatus() {
    setCheckingPayment(true);
    setError("");
    try {
      const result = await apiRequest<BillingSummary>("/api/v1/billing/checkout", {
        cache: "no-store",
      });
      setSummary(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : text("Could not check payment status."));
    } finally {
      setCheckingPayment(false);
    }
  }

  const quotedCountry = summary?.billingCountryCode;
  useEffect(() => {
    if (!billingCountryCode || billingCountryCode === quotedCountry || pending) return;
    const controller = new AbortController();
    setLoadingQuote(true);
    setError("");
    apiRequest<BillingSummary>(
      "/api/v1/billing/checkout?" + new URLSearchParams({ billingCountryCode }),
      { cache: "no-store", signal: controller.signal },
    ).then((result) => {
      if (!controller.signal.aborted) setSummary(result);
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : text("Could not check payment status."));
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingQuote(false);
    });
    return () => {
      controller.abort();
      setLoadingQuote(false);
    };
  }, [billingCountryCode, quotedCountry, pending, text]);

  useEffect(() => {
    if (error) document.getElementById("billing-flow-error")?.focus();
  }, [error]);

  async function beginCheckout() {
    setLoading(true);
    setError("");
    try {
      if (!billingCountryCode) {
        setError(text("Choose your billing country before continuing."));
        return;
      }
      if (!legalAccepted) {
        setError(text("Please review and accept the subscription terms before continuing."));
        return;
      }
      const expectedRecurringAmount = summary?.payFastZarAmount;
      if (quotedCountry !== billingCountryCode || !expectedRecurringAmount || loadingQuote) return;
      const result = await apiRequest<{
        action: string;
        fields: Record<string, string>;
        checkoutExpiresAt: string;
      }>("/api/v1/billing/checkout", {
        method: "POST",
        body: JSON.stringify({
          billingCountryCode,
          expectedRecurringAmount,
          expectedInitialAmount: onTrial ? "0.00" : expectedRecurringAmount,
        }),
      });
      const form = document.createElement("form");
      form.method = "post";
      form.action = result.action;
      form.hidden = true;
      for (const [name, value] of Object.entries(result.fields)) {
        const field = document.createElement("input");
        field.type = "hidden";
        field.name = name;
        field.value = value;
        form.append(field);
      }
      document.body.append(form);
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
      HTMLFormElement.prototype.submit.call(form);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setLegalAccepted(false);
        setError(e.message);
        try {
          setSummary(
            await apiRequest<BillingSummary>("/api/v1/billing/checkout?" + new URLSearchParams({ billingCountryCode }), { cache: "no-store" }),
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
            ? pendingExpired ? "Checkout expired - confirmation required" : "Awaiting PayFast confirmation"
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
  const billingCountries = countryOptions(language);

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
          {!pending && !canSubscribe && monthlyAmount != null ? (
            <p className="font-semibold">
              {monthlyAmount} {currency} {text("per month, excluding VAT")}
            </p>
          ) : null}
          {summary?.priceCurrency === "USD" && summary.payFastZarAmount && !canSubscribe ? (
            <p className="text-yes-muted">
              {text("PayFast charges")} R{summary.payFastZarAmount} {text("per month")}.
            </p>
          ) : null}
          {summary?.subscriptionVatRate != null && summary.subscriptionVatAmount != null ? (
            <p className="text-yes-muted">
              {text("Current monthly charge")}: R{summary.subscriptionAmount}.{" "}
              {summary.subscriptionVatRate > 0 ? (
                <>{text("including")} {Math.round(summary.subscriptionVatRate * 100)}% {text("South African VAT")} (R{summary.subscriptionVatAmount}).</>
              ) : text("No South African VAT was applied to this mandate.")}
            </p>
          ) : null}
          {active && summary.subscriptionAmount != null && summary.subscriptionVatRate == null ? (
            <p className="text-yes-muted">
              {text("This mandate predates the saved VAT breakdown. Its recurring amount remains as authorised. Contact support before changing the payment arrangement.")}
            </p>
          ) : null}
          {!pending && !summary?.quoteAvailable && !summary?.subscriptionAmount && summary ? (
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
          {recoveryMessage && <p role="status" className="text-yes-muted">{text(recoveryMessage)}</p>}
          {pending ? (
            <div className="grid justify-items-start gap-2">
              <p className="text-yes-muted">
                {text(
                  onTrial
                    ? "Your trial is still active. We haven't confirmed your subscription setup yet. Check payment status before trying again."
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
                <div className="grid gap-2 rounded-xl border border-yes-line p-3">
                  <p className="font-semibold">{text("Checkout expired - confirmation required")}</p>
                  <p className="text-yes-muted">{text("We need to confirm the previous checkout was closed before allowing another payment.")}</p>
                  {summary?.checkoutReference && (
                    <p className="text-yes-muted">{text("Checkout reference:")} <code className="break-all">{summary.checkoutReference}</code></p>
                  )}
                  <button className="button button-secondary w-fit" type="button" disabled={checkingPayment} onClick={() => void recoverExpiredCheckout()}>
                    {text(checkingPayment ? "Checking payment status." : "Resolve expired checkout")}
                  </button>
                  <p className="text-yes-muted">
                  {text(
                    "Still unresolved? Contact support before retrying to avoid a duplicate payment.",
                  )}{" "}
                  <Link className="underline underline-offset-4" href="/support">
                    {text("Contact support")}
                  </Link>
                  .
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
          {canSubscribe ? (
            <div className="grid gap-3 rounded-xl border border-yes-line p-4">
              <div className="grid gap-1">
                <h3 className="font-semibold">{text("Set up your subscription")}</h3>
                <p className="text-yes-muted">
                  {text("Enter your card details securely on PayFast.")}
                </p>
              </div>
              <div className="grid max-w-lg gap-3" data-billing-country-row>
                {editingBillingCountry || !billingCountryCode ? (
                <div className="grid max-w-lg gap-1.5">
                  <label className="grid max-w-sm gap-1 text-sm font-semibold" htmlFor="billing-country">
                    {text("Billing country")}
                    <select
                      className="input"
                      id="billing-country"
                      aria-describedby="billing-country-help"
                      onChange={(event) => {
                        setBillingCountryCode(event.target.value);
                        setLegalAccepted(false);
                        setError("");
                      }}
                      value={billingCountryCode}
                    >
                      <option value="">{text("Select country")}</option>
                      {billingCountries.map((country) => (
                        <option key={country.value} value={country.value}>{country.label}</option>
                      ))}
                    </select>
                  </label>
                  <p id="billing-country-help" className="text-sm text-yes-muted">
                    {text("Your billing country determines whether South African VAT applies.")}
                  </p>
                </div>
                ) : (
                  <p className="text-sm text-yes-muted">
                    {text("Billing country")}: {billingCountries.find((country) => country.value === billingCountryCode)?.label ?? billingCountryCode}{" "}
                    <button className="underline underline-offset-2" onClick={() => setEditingBillingCountry(true)} type="button">
                      {text("Change billing country")}
                    </button>
                  </p>
                )}
                {quotedCountry === billingCountryCode && summary.payFastZarAmount && !loadingQuote ? (
                  <div className="text-sm" aria-live="polite">
                    <p className="font-semibold">
                      R{summary.payFastZarAmount} {text("per month in ZAR, including applicable South African VAT")}.
                    </p>
                    {onTrial && summary.trialEndsAt ? (
                      <p className="text-yes-muted">
                        {text("R0 today. Your first payment is on")} {new Date(summary.trialEndsAt).toLocaleDateString(language)}.
                      </p>
                    ) : null}
                  </div>
                ) : null}
                <div className="min-w-0">
                  <label className="text-sm leading-snug" style={{ display: "inline-flex", flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                    <input
                      checked={legalAccepted}
                      className="mt-[3px] shrink-0"
                        style={{ width: 16, height: 16, padding: 0 }}
                      disabled={!billingCountryCode || quotedCountry !== billingCountryCode || !summary.payFastZarAmount || loadingQuote}
                      onChange={(event) => setLegalAccepted(event.target.checked)}
                      type="checkbox"
                    />
                    <span>{text("I confirm my country and accept the recurring subscription terms.")}</span>
                  </label>
                </div>
                <ul className="grid gap-1 text-xs text-yes-muted" aria-label={text("Subscription policies")}>
                  <li><Link className="underline underline-offset-2" href="/terms-of-service" target="_blank">{text("Terms")}</Link></li>
                  <li><Link className="underline underline-offset-2" href="/cancellation-policy" target="_blank">{text("Cancellation Policy")}</Link></li>
                  <li><Link className="underline underline-offset-2" href="/refund-policy" target="_blank">{text("Refund Policy")}</Link></li>
                  <li><Link className="underline underline-offset-2" href="/privacy-policy" target="_blank">{text("Privacy Policy")}</Link></li>
                  <li><Link className="underline underline-offset-2" href="/delivery-policy" target="_blank">{text("Digital Service Delivery Policy")}</Link></li>
                </ul>
              </div>
              <button
                className="button button-primary w-fit"
                disabled={loading || loadingQuote || !summary.configured || !summary.quoteAvailable || !summary.payFastZarAmount || quotedCountry !== billingCountryCode || !billingCountryCode || !legalAccepted}
                aria-describedby={
                  summary.configured && summary.quoteAvailable
                    ? undefined
                    : "billing-checkout-unavailable"
                }
                onClick={() => void beginCheckout()}
                type="button"
              >
                <CreditCard aria-hidden="true" size={16} />
                {text(loading ? "Preparing checkout." : "Pay by card")}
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
          {error ? <p id="billing-flow-error" role="alert" tabIndex={-1} className="text-sm font-medium text-red-700 dark:text-red-300">{error}</p> : null}
          {!isCouple ? (
            <details className="border-t border-yes-line pt-3">
              <summary className="cursor-pointer font-semibold">
                {text("Why choose Yes Planner")}
              </summary>
              <div className="mt-3 grid gap-2">
                <div>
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
            </details>
          ) : null}
        </div>
      </section>
      <section
        aria-labelledby="billing-invoices-heading"
        className="panel grid gap-3"
      >
        <header>
          <h2 id="billing-invoices-heading" className="font-serif text-xl">
            {text("Tax invoices")}
          </h2>
          <p className="mt-1 text-sm text-yes-muted">
            {text("Invoices are available for confirmed subscription payments.")}
          </p>
        </header>
        {invoicesLoading ? (
          <p className="text-sm text-yes-muted" role="status">{text("Loading invoices…")}</p>
        ) : invoicesError ? (
          <p className="text-sm text-yes-muted" role="alert">
            {text("Invoices could not be loaded. Please refresh and try again.")}
          </p>
        ) : invoiceSetupRequired ? (
          <p className="text-sm text-yes-muted">
            {text("Invoices will appear here after the seller’s registered business and VAT details are configured.")}
          </p>
        ) : fullInvoiceDetailsRequired ? (
          <p className="text-sm text-yes-muted">
            {text("A full tax invoice for a payment over R5,000 needs recipient billing details. Contact support to request it.")}
          </p>
        ) : invoices.length ? (
          <ul className="grid gap-2">
            {invoices.map((invoice) => (
              <li className="flex flex-wrap items-center justify-between gap-3 border-t border-yes-line pt-3" key={invoice.invoiceId}>
                <div className="min-w-0">
                  <p className="font-semibold">{invoice.invoiceNumber}</p>
                  <p className="text-sm text-yes-muted">
                    {invoice.description} · {invoice.issuedAt ? new Date(invoice.issuedAt).toLocaleDateString(language) : ""} · {invoice.currency} {invoice.amount.toFixed(2)}
                  </p>
                </div>
                {invoice.ready ? (
                  <Link
                    className="button button-secondary min-h-11"
                    href={`/api/v1/billing/invoices/${encodeURIComponent(invoice.invoiceId)}`}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <FileText aria-hidden="true" size={16} />
                    {text("View or print")}
                  </Link>
                ) : (
                  <Link className="text-sm underline underline-offset-4" href="/support">
                    {text("Contact support for this invoice")}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-yes-muted">{text("No confirmed subscription payments yet.")}</p>
        )}
      </section>
    </Wrapper>
  );
}
