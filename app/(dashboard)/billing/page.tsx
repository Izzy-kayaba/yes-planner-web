import { BillingClient } from "@/features/billing/BillingClient";
import { requirePageRole } from "@/lib/auth/session";

export default async function BillingPage() {
  const session = await requirePageRole(["Vendor", "Venue", "Couple"], { allowUnpaidPlan: true });
  const accountType = session.user.accountType;
  if (accountType !== "Vendor" && accountType !== "Venue" && accountType !== "Couple") {
    return null;
  }
  return <BillingClient accountType={accountType} />;
}
