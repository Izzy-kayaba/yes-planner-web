import "server-only";

import { mongoDb } from "@/lib/mongodb";
import type { AuthorizedSession } from "@/lib/auth/session";

const TRIAL_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export type LumiAccountType = "Couple" | "Vendor" | "Venue";
export type LumiAccess = {
  allowed: boolean;
  reason: "active-plan" | "trial" | "trial-ended" | "plan-required";
  accountType: LumiAccountType;
  trialDaysRemaining: number;
};

export type LumiAccessView = LumiAccess | null;

function dateValue(value: unknown) {
  const date = value instanceof Date ? value : typeof value === "string" ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? date : null;
}

export function resolveLumiAccess(
  input: {
    accountType: LumiAccountType;
    createdAt: unknown;
    subscription: { accountType?: unknown; planId?: unknown; status?: unknown; cancelAt?: unknown } | null;
  },
  now = Date.now(),
): LumiAccess {
  const { accountType, subscription } = input;
  const cancelAt = dateValue(subscription?.cancelAt);
  const subscriptionIsEntitled =
    subscription?.status === "active" ||
    (subscription?.status === "cancelled" && cancelAt !== null && cancelAt.getTime() > now);
  const matchingActiveSubscription =
    subscriptionIsEntitled &&
    subscription.accountType === accountType &&
    (accountType !== "Couple" || subscription.planId === "couple-ai");

  if (matchingActiveSubscription) {
    return { allowed: true, reason: "active-plan", accountType, trialDaysRemaining: 0 };
  }

  if (accountType === "Couple") {
    return { allowed: false, reason: "plan-required", accountType, trialDaysRemaining: 0 };
  }

  const createdAt = dateValue(input.createdAt);
  const trialEndsAt = createdAt ? createdAt.getTime() + TRIAL_DAYS * DAY_MS : 0;
  const trialDaysRemaining = Math.max(0, Math.ceil((trialEndsAt - now) / DAY_MS));
  if (trialEndsAt > now) {
    return { allowed: true, reason: "trial", accountType, trialDaysRemaining };
  }
  return { allowed: false, reason: "trial-ended", accountType, trialDaysRemaining: 0 };
}

export async function getLumiAccess(session: AuthorizedSession): Promise<LumiAccess | null> {
  const accountType = session.user.accountType;
  if (accountType !== "Couple" && accountType !== "Vendor" && accountType !== "Venue") return null;
  const user = await mongoDb.collection("user").findOne(
    { email: session.user.email.toLowerCase() },
    { projection: { _id: 1, createdAt: 1, emailVerified: 1 } },
  );
  if (!user || user.emailVerified !== true) return null;
  const subscription = await mongoDb.collection("subscriptions").findOne({ userId: String(user._id) });
  return resolveLumiAccess({
    accountType,
    createdAt: user.createdAt,
    subscription: subscription
      ? {
          accountType: subscription.accountType,
          planId: subscription.planId,
          status: subscription.status,
          cancelAt: subscription.cancelAt,
        }
      : null,
  });
}
