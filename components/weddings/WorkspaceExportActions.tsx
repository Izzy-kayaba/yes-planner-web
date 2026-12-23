"use client";
// Purpose: provides consistent CSV and branded PDF export actions for wedding workspace sections.

import { Download, FileText } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { downloadWorkspacePdf } from "@/lib/pdf-export";

const sectionLabels: Record<string, string> = {
  guests: "Guests",
  budget: "Budget",
  tasks: "Tasks",
  vendors: "Vendors",
  timeline: "Timeline",
  seating: "Seating",
  "food-drinks": "Food and drinks",
  documents: "Documents",
  bookings: "Bookings",
};

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

export function WorkspaceExportActions({
  section,
  mobileCollapsible = false,
  disabled = false,
}: {
  section: string;
  mobileCollapsible?: boolean;
  disabled?: boolean;
}) {
  const { text } = useLanguage();
  const [pdfLoading, setPdfLoading] = useState(false);
  const label = sectionLabels[section] ?? "Wedding workspace";
  const isChecklist = section === "guests" || section === "tasks";
  const pdfActionLabel = isChecklist ? text("Save checklist PDF") : text("Save as PDF");

  async function downloadPdf() {
    if (disabled) return;
    setPdfLoading(true);
    try {
      await downloadWorkspacePdf(section, label);
    } finally {
      setPdfLoading(false);
    }
  }

  function downloadCsv() {
    if (disabled) return;
    const rows = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".data-table .table-head, .data-table .table-row, .budget-row, .timeline-row, .table-card, .vendor-card, .booking-card, .file-list > div, .menu-card",
      ),
    );
    const content = rows
      .map((row) =>
        Array.from(row.children)
          .filter((cell) => !(cell.querySelector("button") && !(cell.textContent ?? "").trim()))
          .map((cell) =>
            csvCell(
              (cell.getAttribute("data-csv-value") ?? cell.textContent ?? "")
                .replace(/\s+/g, " ")
                .trim(),
            ),
          )
          .join(","),
      )
      .join("\r\n");
    const blob = new Blob([`${content}\r\n`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${label.toLowerCase().replaceAll(" ", "-")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const actions = (
    <div className="flex flex-wrap gap-2 max-sm:flex-col">
      <button
        className="button button-secondary max-sm:w-full"
        disabled={disabled || pdfLoading}
        onClick={downloadPdf}
        type="button"
      >
        <FileText size={15} />
        {pdfLoading
          ? isChecklist
            ? text("Preparing checklist…")
            : "Preparing PDF…"
          : pdfActionLabel}
      </button>
      <button className="button button-secondary max-sm:w-full" disabled={disabled} onClick={downloadCsv} type="button">
        <Download size={15} /> {text("Download CSV")}
      </button>
    </div>
  );

  if (!mobileCollapsible) return actions;
  return (
    <details className="budget-export-menu">
      <summary className="button button-secondary">{text("Export")}</summary>
      {actions}
    </details>
  );
}
