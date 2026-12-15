"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, LockKeyhole, Minus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { apiRequest } from "@/lib/api/client";
import type { SapphireAccessView } from "@/lib/assistant/access";
import { sapphireDestinations } from "@/lib/assistant/platform-guide";

type Message = { role: "user" | "assistant"; content: string };

function renderGuideLinks(content: string, destinations: readonly { href: string }[]) {
  const parts = [];
  let offset = 0;
  for (const match of content.matchAll(/\[([^\]\n]+)\]\((\/[^\s)]+)\)/g)) {
    const [raw, label, href] = match;
    const index = match.index ?? 0;
    parts.push(content.slice(offset, index));
    parts.push(destinations.some((entry) => entry.href === href)
      ? <Link className="underline underline-offset-2" key={index} href={href}>{label}</Link>
      : label);
    offset = index + raw.length;
  }
  parts.push(content.slice(offset));
  return parts;
}

function AssistantLogo({ small = false }: { small?: boolean }) {
  return (
    <span className={`assistant-logo-crop${small ? " small" : ""}`}>
      <Image
        src="/assets/Yes_Planner_Logo_Variant_4.jpeg"
        alt=""
        aria-hidden="true"
        width={1024}
        height={1024}
        priority
      />
    </span>
  );
}

export function FloatingAssistant({
  access,
  configured,
}: {
  access: SapphireAccessView;
  configured: boolean;
}) {
  const { language, text } = useLanguage();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const widgetRef = useRef<HTMLDivElement>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const ready = Boolean(access?.allowed && configured);

  useEffect(() => {
    const conversation = conversationRef.current;
    if (open && conversation) conversation.scrollTop = conversation.scrollHeight;
  }, [open, messages, busy, error]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function closeOnOutsidePointer(event: PointerEvent) {
      if (event.target instanceof Node && !widgetRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = draft.trim();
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
      setError(cause instanceof Error ? text(cause.message) : text("Sapphire could not reply just now. Try again."));
    } finally {
      setBusy(false);
    }
  }

  const lockedMessage = !access
    ? "Sapphire is unavailable for this account."
    : !access.allowed
      ? access.accountType === "Couple"
        ? "Unlock Sapphire with Couple AI."
        : "Sapphire is available with an active plan."
      : "Sapphire is unavailable right now.";

  return (
    <div className="assistant-widget" ref={widgetRef}>
      <section
        id="assistant-widget-panel"
        className={`assistant-widget-panel${open ? " is-open" : ""}`}
        aria-hidden={!open}
        inert={!open}
        aria-labelledby="assistant-widget-title"
      >
        <header className="assistant-widget-header">
            <AssistantLogo />
            <div>
              <h2 id="assistant-widget-title">Sapphire</h2>
              <p>{text("Your wedding planning helper")}</p>
            </div>
            <button
              className="assistant-widget-minimize"
              type="button"
              aria-label={text("Minimize Sapphire")}
              title={text("Minimize")}
              onClick={() => setOpen(false)}
            >
              <Minus size={16} aria-hidden="true" />
            </button>
        </header>
        <div className="assistant-widget-content" ref={conversationRef}>
            {!ready ? (
              <div className="assistant-widget-locked" role="status">
                <LockKeyhole size={18} aria-hidden="true" />
                <div>
                  <p>{text(lockedMessage)}</p>
                  {access && !access.allowed ? (
                    <Link
                      className="button button-primary"
                      href={access.accountType === "Couple" ? "/settings?tab=billing" : "/billing"}
                    >
                      {text(access.accountType === "Couple" ? "Unlock Couple AI" : "View billing")} →
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : (
              <>
                {messages.length === 0 ? (
                  <article className="assistant-widget-welcome">
                    <AssistantLogo small />
                    <div>
                      <strong>{text("Hello")}</strong>
                      <p>{text("Ask where to find a feature or how to do something in Yes Planner.")}</p>
                    </div>
                  </article>
                ) : messages.map((message, index) => (
                  <article className={`assistant-widget-message ${message.role}`} key={`${index}-${message.role}`}>
                    <strong>{message.role === "assistant" ? "Sapphire" : text("You")}</strong>
                    <p>{message.role === "assistant" && access
                      ? renderGuideLinks(message.content, sapphireDestinations(access.accountType))
                      : message.content}</p>
                  </article>
                ))}
                {busy ? <p className="assistant-widget-status" role="status">{text("Sapphire is thinking…")}</p> : null}
                {error ? <p className="assistant-widget-error" role="alert">{error}</p> : null}
              </>
            )}
        </div>
        {ready ? (
            <form className="assistant-widget-composer" onSubmit={(event) => void send(event)}>
              <label className="sr-only" htmlFor="assistant-widget-message">{text("Ask Sapphire a question")}</label>
              <textarea
                id="assistant-widget-message"
                ref={inputRef}
                maxLength={4000}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder={text("Ask Sapphire…")}
                value={draft}
              />
              <button className="assistant-widget-send" disabled={!draft.trim() || busy} type="submit" aria-label={text("Send message")}>
                <ArrowUp size={19} />
              </button>
              <p>{text("Sapphire can make mistakes. Check important wedding details with the people involved.")}</p>
            </form>
        ) : null}
      </section>
      <button
        className={`assistant-float${open ? " assistant-float-minimized" : ""}`}
        type="button"
        aria-expanded={open}
        aria-controls="assistant-widget-panel"
        aria-label={text(open ? "Open minimized Sapphire chat" : "Open Sapphire chat")}
        title="Sapphire"
        onClick={() => setOpen((value) => !value)}
      >
        <AssistantLogo />
        <span className="assistant-float-label">Sapphire</span>
      </button>
    </div>
  );
}
