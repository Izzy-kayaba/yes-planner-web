// Purpose: implements app/(auth)/complete-profile/page.tsx for the Yes Planner web application.
import { redirect } from "next/navigation";
import { AuthHeading } from "@/features/auth/AuthHeading";
import { ProfileCompletionForm } from "@/features/auth/ProfileCompletionForm";
import { requirePageRole } from "@/lib/auth/session";
import { mongoDb } from "@/lib/mongodb";
import { getTextTranslator } from "@/lib/i18n-server";

export default async function CompleteProfilePage() {
  const session = await requirePageRole();
  if (session.user.role === "Vendor" && !session.user.emailVerified) {
    redirect("/check-vendor-email");
  }
  const text = await getTextTranslator();
  const user = await mongoDb.collection("user").findOne({ email: session.user.email });
  const requiresBusinessName =
    session.user.role === "Vendor" &&
    !(await mongoDb
      .collection("vendorProfiles")
      .findOne({ ownerUserId: session.user.id }, { projection: { _id: 1 } }));
  if (user?.phoneNumber && !requiresBusinessName) redirect("/dashboard");
  return (
    <div className="auth-card">
      <AuthHeading mode="register" />
      <div className="alert alert-info mb-5">
        {text(
          requiresBusinessName
            ? "Enter the business name couples will see."
            : "A valid phone number is required before you continue.",
        )}
      </div>
      <ProfileCompletionForm
        firstName={String(user?.firstName ?? "")}
        lastName={String(user?.lastName ?? "")}
        phoneNumber={String(user?.phoneNumber ?? "")}
        requiresBusinessName={requiresBusinessName}
      />
    </div>
  );
}
