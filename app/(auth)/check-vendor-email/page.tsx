import { redirect } from "next/navigation";
import { VendorEmailVerification } from "@/features/auth/VendorEmailVerification";
import { requirePageRole } from "@/lib/auth/session";

export default async function CheckVendorEmailPage() {
  const session = await requirePageRole(["Vendor"]);
  if (session.user.emailVerified) redirect("/vendor");
  return <VendorEmailVerification email={session.user.email} />;
}
