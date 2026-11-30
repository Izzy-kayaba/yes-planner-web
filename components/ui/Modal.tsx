"use client";
// Purpose: implements components/ui/Modal.tsx for the Yes Planner web application.

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";

export function Modal({
  open,
  title,
  description,
  children,
  onClose,
  managesBodyScroll = false,
}: {
  open: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  managesBodyScroll?: boolean;
}) {
  const { text } = useLanguage();
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement;
    getFocusable(dialogRef.current)[0]?.focus({ preventScroll: true });
    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const elements = getFocusable(dialogRef.current);
      if (!elements.length) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <section
        className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-yes-line bg-yes-surface p-6 shadow-yes max-sm:max-h-[calc(100dvh-2rem)] max-sm:rounded-xl max-sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        ref={dialogRef}
      >
        <header className="mb-5 flex shrink-0 items-start justify-between gap-5">
          <div>
            <h2 id="modal-title" className="text-2xl">
              {text(title)}
            </h2>
            {description && <p className="mt-1 text-sm text-yes-muted">{text(description)}</p>}
          </div>
          <button
            className="icon-button"
            type="button"
            onClick={onClose}
            aria-label={text("Close dialog")}
          >
            <X size={18} />
          </button>
        </header>
        {managesBodyScroll ? (
          children
        ) : (
          <div className="yes-modal-scroll min-h-0 overflow-y-auto overscroll-contain p-0.5">
            {children}
          </div>
        )}
      </section>
    </div>
  );
}

function getFocusable(root: HTMLElement | null) {
  if (!root) return [];
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    ),
  );
}
