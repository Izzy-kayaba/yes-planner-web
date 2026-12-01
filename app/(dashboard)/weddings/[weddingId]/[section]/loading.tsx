"use client";

import { useParams } from "next/navigation";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { RoutePending } from "@/components/ui/RoutePending";
import { WorkspaceSkeleton } from "@/components/ui/WorkspaceSkeleton";
import { WeddingToolHeader } from "@/features/weddings/WeddingToolHeader";

const sections = {
  guests: { variant: "guests" },
  budget: { variant: "budget" },
  tasks: { variant: "tasks" },
  vendors: { variant: "vendors", includeMetrics: true },
  timeline: { variant: "timeline" },
  bookings: { variant: "bookings" },
  payments: { variant: "payments" },
  seating: { variant: "seating" },
  website: { variant: "publication" },
  "food-drinks": { variant: "food" },
  documents: { variant: "table", columns: 6 },
  reports: { variant: "reports", includeMetrics: true },
} as const;

export default function WeddingSectionLoading() {
  const { section } = useParams<{ section?: string }>();
  const { text } = useLanguage();
  if (!section || !Object.hasOwn(sections, section)) return <RoutePending />;

  return (
    <div className="section-stack">
      <WeddingToolHeader section={section} loading />
      <WorkspaceSkeleton
        {...sections[section as keyof typeof sections]}
        label={text("Loading wedding tool")}
      />
    </div>
  );
}
