import "server-only";

import { mongoDb } from "@/lib/mongodb";
import { resolveBusinessPlanAccess } from "@/lib/billing/access-rules";
export { resolveBusinessPlanAccess } from "@/lib/billing/access-rules";

export async function getBusinessPlanAccess(email: string, accountType: "Vendor" | "Venue") {
  const user = await mongoDb.collection("user").findOne(
    { email: email.toLowerCase() },
    { projection: { _id: 1, createdAt: 1 } },
  );
  const subscription = user
    ? await mongoDb.collection("subscriptions").findOne({ userId: String(user._id) })
    : null;
  return resolveBusinessPlanAccess({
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
}
