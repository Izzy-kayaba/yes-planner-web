/** An elapsed local timer never proves that a PayFast payment was not made. */
export function expiredCheckout(subscription: {
  status?: unknown;
  checkoutExpiresAt?: unknown;
}, now = new Date()) {
  return subscription.status === "checkout_pending" &&
    subscription.checkoutExpiresAt instanceof Date &&
    Number.isFinite(subscription.checkoutExpiresAt.getTime()) &&
    subscription.checkoutExpiresAt <= now;
}

export function confirmedTerminalCheckout(status: unknown) {
  return typeof status === "string" && ["FAILED", "CANCELLED"].includes(status.toUpperCase());
}

/** The provider response must refer to this exact checkout and not be ambiguous. */
export function confirmedTerminalProviderResponse(
  result: unknown,
  paymentId: string,
  providerTransactionId: string,
) {
  const parsed = result as { status?: unknown; data?: { response?: { status?: unknown; pf_payment_id?: unknown; m_payment_id?: unknown; token?: unknown; transaction_token?: unknown } } } | null;
  const response = parsed?.data?.response;
  return parsed?.status === "success" && Boolean(response) &&
    String(response?.pf_payment_id ?? "") === providerTransactionId &&
    String(response?.m_payment_id ?? "") === paymentId &&
    !response?.token && !response?.transaction_token &&
    confirmedTerminalCheckout(response?.status);
}

export function recoveredCheckoutStatus(accountType: string, trialEndsAt: unknown, now = new Date()) {
  return accountType !== "Couple" && trialEndsAt instanceof Date && trialEndsAt > now
    ? "trial" : "payment_required";
}
/** Test-only escape hatch: never infer live cancellation from missing payment evidence. */
export function canReleaseAbandonedSandboxCheckout(input: {
  mode: string;
  deploymentEnvironment?: string;
  paymentStatus: unknown;
  providerTransactionId: unknown;
  hasPaymentEvidence: boolean;
  checkoutExpiresAt: unknown;
}, now = new Date()) {
  return input.mode === "sandbox" &&
    input.deploymentEnvironment === "preview" &&
    input.paymentStatus === "checkout-created" &&
    !input.providerTransactionId && !input.hasPaymentEvidence &&
    input.checkoutExpiresAt instanceof Date &&
    now.getTime() - input.checkoutExpiresAt.getTime() >= 24 * 60 * 60 * 1000;
}
