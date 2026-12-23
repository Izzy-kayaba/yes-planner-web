import { redirect } from "next/navigation";
import { getAuthorizedSession } from "@/lib/auth/session";

export default async function CheckVendorEmailPage() {
  const session = await getAuthorizedSession();
  if (!session) redirect("/login");
  if (session.user.role !== "Vendor") redirect("/settings");
  if (session.user.emailVerified) redirect("/vendor");
  redirect("/verify-email");
}
