// Purpose: implements app/(auth)/login/page.tsx for the Yes Planner web application.
import type { Metadata } from "next";
import { AuthForm } from "@/features/auth/AuthForm";
import { AuthHeading } from "@/features/auth/AuthHeading";
import { getTextTranslator } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const text = await getTextTranslator();
  return { title: text("Sign in") };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const { notice } = await searchParams;
  return (
    <div className="auth-card">
      <AuthHeading mode="login" />
      <AuthForm mode="login" initialNotice={notice === "verify-email" ? notice : undefined} />
    </div>
  );
}
