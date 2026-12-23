"use client";

import { createContext, useContext, useLayoutEffect } from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";

export const WorkspaceReadyContext = createContext<((ready: boolean) => void) | null>(null);

// Keep the surrounding workspace mounted while indicating unresolved data.
export function WorkspaceLoadNotice({ loading, error, onRetry }: { loading: boolean; error: string | null; onRetry: () => void }) {
  const { text } = useLanguage();
  const reportReady = useContext(WorkspaceReadyContext);
  useLayoutEffect(() => {
    reportReady?.(!loading && !error);
    return () => reportReady?.(false);
  }, [loading, error, reportReady]);
  if (loading) return <p className="col-span-full text-sm text-yes-muted" role="status">{text("Loading workspace")}</p>;
  if (error) return <div className="col-span-full flex flex-wrap items-center gap-2 text-sm" role="alert"><span>{text("Check your connection and try again.")}</span><button className="button button-secondary" onClick={onRetry} type="button">{text("Try again")}</button></div>;
  return null;
}
