const TRIAL_MS = 30 * 24 * 60 * 60 * 1000;
export const PAYMENT_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

export type BusinessPlanAccess = {
  allowed: boolean;
  reason: "trial" | "active" | "cancelled-until" | "payment-grace" | "payment-required";
  trialEndsAt: Date | null;
  accessUntil: Date | null;
};

function asDate(value: unknown): Date | null {
  const date = value instanceof Date ? value : typeof value === "string" ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? date : null;
}

/** Card setup is not allowed until a business trial has fully elapsed. */
export function businessTrialBlocksCheckout(accountType: string, trialEndsAt: unknown, now = Date.now()) {
  const end = asDate(trialEndsAt);
  return (accountType === "Vendor" || accountType === "Venue") && Boolean(end && end.getTime() > now);
}

export function resolveBusinessPlanAccess(
  input: {
    accountType: string;
    createdAt: unknown;
    subscription: { accountType?: unknown; planId?: unknown; status?: unknown; cancelAt?: unknown; pastDueAt?: unknown; updatedAt?: unknown; nextBillingDate?: unknown } | null;
  },
  now = Date.now(),
): BusinessPlanAccess {
  const trialStart = asDate(input.createdAt);
  const trialEndsAt = trialStart ? new Date(trialStart.getTime() + TRIAL_MS) : null;
  const subscription = input.subscription;
  const expectedPlanId = input.accountType === "Couple"
    ? "couple-ai"
    : `${input.accountType.toLowerCase()}-monthly`;
  const matchesAccount = subscription?.accountType === input.accountType && subscription.planId === expectedPlanId;

  if (matchesAccount && subscription?.status === "active") {
    const nextBillingDate = asDate(subscription.nextBillingDate);
    if (nextBillingDate && nextBillingDate.getTime() <= now) {
      const renewalGraceEndsAt = new Date(nextBillingDate.getTime() + PAYMENT_GRACE_MS);
      if (renewalGraceEndsAt.getTime() > now) {
        return { allowed: true, reason: "payment-grace", trialEndsAt, accessUntil: renewalGraceEndsAt };
      }
      return { allowed: false, reason: "payment-required", trialEndsAt, accessUntil: null };
    }
    return { allowed: true, reason: "active", trialEndsAt, accessUntil: nextBillingDate };
  }

  const cancelAt = asDate(subscription?.cancelAt);
  if (matchesAccount && subscription?.status === "cancelled" && cancelAt && cancelAt.getTime() > now) {
    return { allowed: true, reason: "cancelled-until", trialEndsAt, accessUntil: cancelAt };
  }

  if (trialEndsAt && trialEndsAt.getTime() > now) {
    return { allowed: true, reason: "trial", trialEndsAt, accessUntil: trialEndsAt };
  }

  const pastDueAt = asDate(subscription?.pastDueAt) ?? asDate(subscription?.updatedAt);
  const graceEndsAt = pastDueAt ? new Date(pastDueAt.getTime() + PAYMENT_GRACE_MS) : null;
  if (matchesAccount && subscription?.status === "past_due" && graceEndsAt && graceEndsAt.getTime() > now) {
    return { allowed: true, reason: "payment-grace", trialEndsAt, accessUntil: graceEndsAt };
  }

  return { allowed: false, reason: "payment-required", trialEndsAt, accessUntil: null };
}
