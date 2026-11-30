"use client";
// Purpose: implements components/ui/Pagination.tsx for the Yes Planner web application.

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";

export const LIST_PAGE_SIZE = 24;

export function Pagination({
  page,
  pageSize = LIST_PAGE_SIZE,
  total,
  onChange,
  alwaysShow = false,
  disabled = false,
}: {
  page: number;
  pageSize?: number;
  total: number;
  onChange(page: number): void;
  alwaysShow?: boolean;
  disabled?: boolean;
}) {
  const { text } = useLanguage();
  const pages = Math.ceil(total / pageSize);
  if (pages === 0 || (pages === 1 && !alwaysShow)) return null;
  function changePage(nextPage: number) {
    if (disabled || nextPage < 1 || nextPage > pages) return;
    onChange(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  return (
    <nav className="flex flex-wrap items-center justify-center gap-2 sm:gap-3" aria-label={text("Pagination")}>
      <button
        className="button button-secondary"
        disabled={disabled || page <= 1}
        type="button"
        onClick={() => changePage(page - 1)}
      >
        <ChevronLeft size={16} /> {text("Previous")}
      </button>
      <span className="whitespace-nowrap text-sm font-bold text-yes-muted" aria-live="polite">
        {text("Page")} {page} / {pages}
      </span>
      <button
        className="button button-secondary"
        disabled={disabled || page >= pages}
        type="button"
        onClick={() => changePage(page + 1)}
      >
        {text("Next")} <ChevronRight size={16} />
      </button>
    </nav>
  );
}
