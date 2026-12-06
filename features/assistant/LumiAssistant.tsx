"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUp, LockKeyhole, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { apiRequest } from "@/lib/api/client";
import type { LumiAccessView } from "@/lib/assistant/access";

type Message = { role: "user" | "assistant"; content: string };

const suggestions = [
  "Help me create a realistic month-by-month wedding plan.",
  "What should I prioritise this week?",
  "Suggest thoughtful questions to ask a venue.",
  "Help me compare two wedding options.",
];

export function LumiAssistant({
  configured,
  access,
}: {
  configured: boolean;
  access: LumiAccessView;
}) {
  const { language, text } = useLanguage();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = Boolean(access?.allowed && configured);
  const lockedTitle = !access
    ? "The AI assistant is unavailable for this account."
    : access.allowed
      ? "The AI assistant is being prepared."
      : access.accountType === "Couple"
        ? "The AI assistant is part of the Couple AI plan."
        : "Your AI assistant trial has ended.";
  const lockedDescription = !access
    ? "Please contact support for help with AI assistant access."
    : access.allowed
      ? "The assistant is not connected yet. No message will be sent until setup is complete."
      : access.accountType === "Couple"
        ? "Open Billing to see the monthly price and subscribe to Couple AI."
        : access.accountType === "Vendor"
          ? "The AI assistant is included in your 30-day Vendor trial. An active Vendor subscription is needed to continue after the trial."
          : "The AI assistant is included in your 30-day Venue trial. An active Venue subscription is needed to continue after the trial.";

  async function send(content = draft) {
    const prompt = content.trim();
    if (!prompt || busy || !ready) return;
    const next = [...messages, { role: "user" as const, content: prompt }].slice(-12);
    setMessages(next);
    setDraft("");
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest<{ message: string }>("/api/v1/assistant/chat", {
        method: "POST",
        body: JSON.stringify({ messages: next, language }),
      });
      setMessages([...next, { role: "assistant", content: result.message }]);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? text(cause.message)
          : text("The AI assistant could not reply just now. Try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dashboard-stack lumi-page">
      <PageHeader
        eyebrow={text("Your wedding companion")}
        title={text("AI assistant")}
        description={text(
          "A thoughtful planning partner for the decisions, details and little questions along the way.",
        )}
      />

      <section className="panel lumi-panel" aria-label={text("AI assistant chat")}>
        <div className="lumi-intro">
          <span className="lumi-mark" aria-hidden="true">
            <Sparkles size={19} />
          </span>
          <div>
            <h2>{text("A little more clarity, one question at a time.")}</h2>
            <p>
              {text(
                "Your AI assistant helps you think through wedding planning. You stay in charge of every decision.",
              )}
            </p>
          </div>
        </div>

        {!ready ? (
          <div className="lumi-locked" role="status">
            <LockKeyhole size={19} aria-hidden="true" />
            <div>
              <strong>{text(lockedTitle)}</strong>
              <p>{text(lockedDescription)}</p>
              {access && !access.allowed ? (
                <Link href="/billing">{text("View plan details")} →</Link>
              ) : null}
              {access?.allowed && access.reason === "trial" ? (
                <p>
                  {text("Trial days remaining")}: {access.trialDaysRemaining}
                </p>
              ) : null}
              {access?.allowed && !configured && access.reason === "active-plan" ? (
                <p>{text("Your account plan is active.")}</p>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            <p className="lumi-privacy-note">
              {text(
                "Your chat stays in this browser and is not saved to your Yes Planner account. Don’t share passwords, payment details or sensitive personal information. Messages are sent to our AI provider to generate replies; the provider’s privacy and retention terms apply.",
              )}
            </p>
            <div
              className="lumi-conversation"
              aria-live="polite"
              aria-label={text("AI assistant conversation")}
            >
              {messages.length === 0 ? (
                <div className="lumi-welcome">
                  <strong>{text("Where would you like a hand?")}</strong>
                  <p>{text("Choose a starting point or ask your own question.")}</p>
                  <div className="lumi-suggestions">
                    {suggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => void send(text(suggestion))}
                      >
                        {text(suggestion)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((message, index) => (
                  <article
                    className={`lumi-message ${message.role}`}
                    key={`${index}-${message.role}`}
                  >
                    <span>{message.role === "assistant" ? text("AI assistant") : text("You")}</span>
                    <p>{message.content}</p>
                  </article>
                ))
              )}
              {busy ? (
                <p className="lumi-thinking" role="status">
                  {text("AI assistant is thinking…")}
                </p>
              ) : null}
            </div>
            {error ? (
              <p className="alert alert-error" role="alert">
                {error}
              </p>
            ) : null}
            <form
              className="lumi-composer"
              onSubmit={(event) => {
                event.preventDefault();
                void send();
              }}
            >
              <label className="sr-only" htmlFor="lumi-message">
                {text("Ask the AI assistant a question")}
              </label>
              <textarea
                id="lumi-message"
                maxLength={4000}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send();
                  }
                }}
                placeholder={text("Ask about your plans, priorities or ideas…")}
                value={draft}
              />
              <button
                className="button button-primary"
                disabled={!draft.trim() || busy}
                type="submit"
                aria-label={text("Send message")}
              >
                <ArrowUp size={18} /> <span>{text("Send")}</span>
              </button>
            </form>
            <p className="lumi-footnote">
              {text(
                "The AI assistant can make mistakes. Check important wedding details with the people involved.",
              )}
            </p>
          </>
        )}
      </section>
    </div>
  );
}