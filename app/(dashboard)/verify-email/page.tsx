import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EmailVerificationCheckpoint } from "@/features/auth/EmailVerificationCheckpoint";
import { getAuthorizedSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Verify your email",
  robots: { index: false, follow: false },
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ delivery?: string }>;
}) {
  const session = await getAuthorizedSession();
  if (!session) redirect("/login");
  if (session.user.emailVerified) {
    redirect(session.user.role === "Vendor" || session.user.role === "Venue" ? "/vendor" : "/dashboard");
  }
  const { delivery } = await searchParams;
  return (
    <EmailVerificationCheckpoint
      email={session.user.email}
      initialDelivery={delivery === "failed" ? "failed" : delivery === "sent" ? "sent" : undefined}
    />
  );
}
