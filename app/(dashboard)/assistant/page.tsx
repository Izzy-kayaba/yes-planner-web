import { redirect } from "next/navigation";
import { requirePageRole } from "@/lib/auth/session";

export default async function AssistantPage() {
  const session = await requirePageRole(["Couple", "Vendor", "Venue"]);
  redirect(session.user.accountType === "Couple" ? "/settings?tab=billing" : "/billing");
}
