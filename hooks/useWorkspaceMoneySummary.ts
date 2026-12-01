"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { apiRequest } from "@/lib/api/client";
import type { WorkspaceMoneySummary } from "@/lib/workspace-money";

export function useWorkspaceMoneySummary(
  module: "budget" | "payments",
  refreshKey: unknown,
  retry: number = 0,
) {
  const { weddingId } = useParams<{ weddingId?: string }>();
  const demo = (process.env.NEXT_PUBLIC_DATA_SOURCE ?? "api") === "demo";
  const [result, setResult] = useState<{
    summary: WorkspaceMoneySummary | null;
    loading: boolean;
    error: string | null;
  }>({ summary: null, loading: !demo, error: null });

  useEffect(() => {
    if (demo || !weddingId) return;
    const controller = new AbortController();
    setResult((previous) => ({ ...previous, loading: true, error: null }));
    void apiRequest<WorkspaceMoneySummary>(
      `/api/v1/weddings/${encodeURIComponent(weddingId)}/workspace/${module}?moneySummary=1`,
      { signal: controller.signal },
    )
      .then((summary) => {
        if (!controller.signal.aborted) setResult({ summary, loading: false, error: null });
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted)
          setResult({ summary: null, loading: false, error: error.message });
      });
    return () => controller.abort();
  }, [demo, module, weddingId, refreshKey, retry]);

  return { ...result, demo };
}
