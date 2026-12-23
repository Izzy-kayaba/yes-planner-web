import "server-only";

import { mongoDb } from "@/lib/mongodb";
import { resolveBusinessPlanAccess } from "@/lib/billing/access-rules";
import type { AuthorizedSession } from "@/lib/auth/session";


export type SapphireAccountType = "Couple" | "Vendor" | "Venue";
export type SapphireAccess = {
  allowed: boolean;
  reason: "active-plan" | "trial" | "payment-grace" | "trial-ended" | "plan-required";
  accountType: SapphireAccountType;
  trialDaysRemaining: number;
};

export type SapphireAccessView = SapphireAccess | null;

export function resolveSapphireAccess(
  input: {
    accountType: SapphireAccountType;
    createdAt: unknown;
    subscription: { accountType?: unknown; planId?: unknown; status?: unknown; cancelAt?: unknown; pastDueAt?: unknown; updatedAt?: unknown; nextBillingDate?: unknown } | null;
  },
  now = Date.now(),
): SapphireAccess {
  const { accountType, subscription } = input;
  const businessAccess = resolveBusinessPlanAccess({
    accountType,
    createdAt: input.createdAt,
    subscription,
  }, now);
  const matchingActiveSubscription = accountType === "Couple"
    ? subscription?.accountType === accountType && subscription?.planId === "couple-ai" &&
      (businessAccess.reason === "active" || businessAccess.reason === "cancelled-until")
    : businessAccess?.reason === "active" || businessAccess?.reason === "cancelled-until";

  if (matchingActiveSubscription) {
    return { allowed: true, reason: "active-plan", accountType, trialDaysRemaining: 0 };
  }

  if (businessAccess.reason === "payment-grace" &&
    (accountType !== "Couple" || subscription?.planId === "couple-ai")) {
    return { allowed: true, reason: "payment-grace", accountType, trialDaysRemaining: 0 };
  }

  if (accountType === "Couple") {
    return { allowed: false, reason: "plan-required", accountType, trialDaysRemaining: 0 };
  }

  if (businessAccess.reason === "trial") {
    const trialDaysRemaining = Math.max(0, Math.ceil(((businessAccess.trialEndsAt?.getTime() ?? now) - now) / (24 * 60 * 60 * 1000)));
    return { allowed: true, reason: "trial", accountType, trialDaysRemaining };
  }
  return { allowed: false, reason: "trial-ended", accountType, trialDaysRemaining: 0 };
}

export async function getSapphireAccess(session: AuthorizedSession): Promise<SapphireAccess | null> {
  const accountType = session.user.accountType;
  if (accountType !== "Couple" && accountType !== "Vendor" && accountType !== "Venue") return null;
  const user = await mongoDb.collection("user").findOne(
    { email: session.user.email.toLowerCase() },
    { projection: { _id: 1, createdAt: 1, emailVerified: 1 } },
  );
  if (!user || user.emailVerified !== true) return null;
  const subscription = await mongoDb.collection("subscriptions").findOne({ userId: String(user._id) });
  return resolveSapphireAccess({
    accountType,
    createdAt: user.createdAt,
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
}
