"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { authClient } from "@/lib/auth-client";

export function VendorEmailVerification({ email }: { email: string }) {
  const { text } = useLanguage();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState("");

  async function resend() {
    setPending(true);
    setFeedback("");
    try {
      const response = await authClient.sendVerificationEmail({
        email,
        callbackURL: "/check-vendor-email",
      });
      setFeedback(
        response.error
          ? "We could not resend the email. Please try again."
          : "Verification email sent. Check your inbox and spam folder.",
      );
    } catch {
      setFeedback("We could not resend the email. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-card section-stack">
      <h1>{text("Verify your email address")}</h1>
      <p>{text("Open the verification link we sent to:")}</p>
      <strong>{email}</strong>
      <p>
        {text(
          "Couples won’t be able to find your business until you verify your email. After verification, you can complete your business profile.",
        )}
      </p>
      <Button type="button" variant="secondary" disabled={pending} onClick={() => void resend()}>
        {text("Resend verification email")}
      </Button>
      <Button type="button" variant="secondary" onClick={() => router.refresh()}>
        {text("Check verification status")}
      </Button>
      <p role="status">{feedback ? text(feedback) : ""}</p>
    </div>
  );
}
