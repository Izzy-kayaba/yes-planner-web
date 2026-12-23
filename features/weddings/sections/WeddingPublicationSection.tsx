"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api/client";
import { WorkspaceLoadNotice } from "@/components/ui/WorkspaceLoadNotice";
import { WeddingPublicationBuilder } from "@/features/weddings/WeddingPublicationBuilder";
import type { WeddingPublication } from "@/lib/wedding-publication";
import { useLanguage } from "@/components/providers/LanguageProvider";

export function WeddingPublicationSection() {
  const { text } = useLanguage();
  const { weddingId } = useParams<{ weddingId: string }>();
  const [publication, setPublication] = useState<WeddingPublication | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setPublication(null);
    setError(null);
    void apiRequest<WeddingPublication>(
      `/api/v1/weddings/${encodeURIComponent(weddingId)}/publication`, { signal: controller.signal },
    )
      .then((result) => { if (!controller.signal.aborted) setPublication(result); })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        const message = cause instanceof Error ? cause.message : "The wedding website could not be loaded.";
        setError(message);
        toast.error(message);
      });
    return () => controller.abort();
  }, [weddingId, attempt]);
  return publication ? (
    <WeddingPublicationBuilder initial={publication} />
  ) : (
    <div className="publication-builder">
      <section className="panel publication-builder-intro">
        <div><p className="eyebrow">{text("Wedding website")}</p><h2>{text("Build the page your guests will see")}</h2><p>{text("Keep it private while you work. When everything feels right, publish it and share one simple address.")}</p></div>
        <WorkspaceLoadNotice loading={!error} error={error} onRetry={() => setAttempt((value) => value + 1)} />
      </section>
      <section className="panel publication-journey"><h3>{text("Your guest page, one step at a time")}</h3><span className="publication-progress-count">—</span></section>
      <div className="publication-quick-actions" aria-label={text("Website actions")}>
        <button className="button button-secondary" type="button" disabled>{text("Save draft")}</button>
        <button className="button button-secondary" type="button" disabled>{text("Preview privately")}</button>
        <button className="button button-primary" type="button" disabled>{text("Publish page")}</button>
      </div>
      <section className="panel publication-builder-section"><h3>{text("Choose what guests should see")}</h3><label><span className="field-label">{text("Hashtag")}</span><input disabled /></label><label><span className="field-label">{text("Your story")}</span><textarea rows={5} disabled /></label></section>
      <section className="panel publication-builder-section"><h3>{text("Help guests arrive with confidence")}</h3><label><span className="field-label">{text("Venue name")}</span><input disabled /></label><label><span className="field-label">{text("Venue address")}</span><input disabled /></label></section>
      <section className="panel publication-builder-section"><h3>{text("Choose the feeling of the page")}</h3><span aria-hidden="true" className="skeleton-block h-10 w-32" /></section>
    </div>
  );
}
