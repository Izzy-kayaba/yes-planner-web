"use client";

import { useLanguage } from "@/components/providers/LanguageProvider";
import { PageHeader } from "@/components/ui/PageHeader";
import { WorkspaceExportActions } from "@/components/weddings/WorkspaceExportActions";
import type { TranslationKey } from "@/lib/i18n";

const titles: Record<string, [TranslationKey, TranslationKey]> = {
  guests: ["wedding.guests", "wedding.guestsDescription"],
  budget: ["wedding.budget", "wedding.budgetDescription"],
  tasks: ["wedding.tasks", "wedding.tasksDescription"],
  vendors: ["wedding.vendors", "wedding.vendorsDescription"],
  timeline: ["wedding.timeline", "wedding.timelineDescription"],
  seating: ["wedding.seating", "wedding.seatingDescription"],
  "food-drinks": ["wedding.food", "wedding.foodDescription"],
  documents: ["wedding.documents", "wedding.documentsDescription"],
  bookings: ["wedding.bookings", "wedding.bookingsDescription"],
  payments: ["wedding.payments", "wedding.paymentsDescription"],
  reports: ["wedding.reports", "wedding.reportsDescription"],
};

const exportSections = new Set([
  "guests",
  "tasks",
  "vendors",
  "timeline",
  "seating",
  "food-drinks",
  "documents",
  "bookings",
]);

export function WeddingToolHeader({
  section,
  loading = false,
}: {
  section: string;
  loading?: boolean;
}) {
  const { t, text } = useLanguage();
  const heading = Object.hasOwn(titles, section) ? titles[section] : undefined;

  return (
    <PageHeader
      eyebrow={text("Wedding workspace")}
      title={
        section === "website"
          ? text("Wedding website")
          : heading
            ? t(heading[0])
            : t("nav.workspace")
      }
      description={
        section === "website"
          ? text("Create a beautiful private page, then publish it when your guests are ready.")
          : heading
            ? t(heading[1])
            : t("dashboard.intro")
      }
      action={
        exportSections.has(section) ? (
          loading ? (
            <span aria-hidden="true" className="skeleton-block h-10 w-32" />
          ) : (
            <WorkspaceExportActions section={section} />
          )
        ) : undefined
      }
    />
  );
}
