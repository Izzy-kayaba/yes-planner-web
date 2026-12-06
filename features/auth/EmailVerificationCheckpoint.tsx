"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { authClient } from "@/lib/auth-client";

export function EmailVerificationCheckpoint({
  email,
  initialDelivery,
}: {
  email: string;
  initialDelivery?: "sent" | "failed";
}) {
  const { text } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(
    initialDelivery === "sent"
      ? "Verification email sent! Please check your inbox and follow the link to activate your account."
      : initialDelivery === "failed"
        ? "We could not send a verification link just now. Please try again."
        : "",
  );

  async function resend() {
    setBusy(true);
    setMessage("");
    try {
      const result = await authClient.sendVerificationEmail({
        email,
        callbackURL: "/api/v1/auth/complete",
      });
      setMessage(
        result.error
          ? text("We could not send a verification link just now. Please try again.")
          : text("Verification email sent! Please check your inbox and follow the link to activate your account."),
      );
    } catch {
      setMessage(text("We could not send a verification link just now. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="email-verification-page section-stack mx-auto w-full max-w-4xl" aria-live="polite">
      <div className="panel section-stack email-verification-card">
        <div className="email-verification-copy">
          <p className="eyebrow">{text("One last step")}</p>
          <h3 className="email-verification-title">{text("Verify your email to unlock your workspace")}</h3>
          <p>
            {text("Email verification is required before you can use the rest of your workspace.")}
          </p>
          <p>
            {text("Send a verification link to")} <strong>{email}</strong>. {text("Open that link to confirm this address and continue to your account.")}
          </p>
        </div>
        <div className="email-verification-actions">
          <Button disabled={busy} onClick={() => void resend()} type="button">
            {text(busy ? "Sending…" : message && !message.includes("could not") ? "Email sent" : "Send verification email")}
          </Button>
        </div>
        {message ? <p role="status">{message}</p> : null}
      </div>
    </div>
  );
}
