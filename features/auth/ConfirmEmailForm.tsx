"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FieldLabel } from "@/components/forms/FieldLabel";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { authClient } from "@/lib/auth-client";

export function ConfirmEmailForm() {
  const { text } = useLanguage();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<"sent" | "failed" | null>(null);

  // Only the address is carried between pages; credentials are never stored.
  useEffect(() => {
    try {
      setEmail(sessionStorage.getItem("yes-verification-email") ?? "");
    } catch {
      // The address remains editable when storage is unavailable.
    }
  }, []);

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const result = await authClient.sendVerificationEmail({
        email: email.trim(),
        callbackURL: "/api/v1/auth/complete",
      });
      setFeedback(result.error ? "failed" : "sent");
    } catch {
      setFeedback("failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-card auth-confirmation">
      <div className="confirmation-icon"><Mail size={28} strokeWidth={1.7} aria-hidden="true" /></div>
      <p className="eyebrow">{text("One last step")}</p>
      <h2>{text("Verify your email address")}</h2>
      <p className="auth-intro">{text("Check your inbox and spam folder for the verification link. Open it, then return here to sign in.")}</p>
      <form className="auth-form" onSubmit={resend}>
        <label>
          <FieldLabel required>{text("Email address")}</FieldLabel>
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => { setEmail(event.target.value); setFeedback(null); }}
            required
          />
        </label>
        <Button disabled={busy} fullWidth type="submit">
          {text(busy ? "Sending…" : "Resend verification email")}
        </Button>
        {feedback && (
          <p role="status" className={`alert confirmation-feedback ${feedback === "sent" ? "alert-success" : "alert-error"}`}>
            {text(feedback === "sent" ? "If this account needs verification, a new link has been sent." : "We could not send a verification link just now. Please try again.")}
          </p>
        )}
        <p className="confirmation-return">
          {text("Already verified?")} <Link href="/login">{text("Sign in")}</Link>
        </p>
      </form>
    </div>
  );
}