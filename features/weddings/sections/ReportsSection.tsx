"use client";
// Purpose: implements features/weddings/sections/ReportsSection.tsx for the Yes Planner web application.

import dynamic from "next/dynamic";
import { AnalyticsSkeleton } from "@/components/ui/SpecialistSkeleton";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { MetricGrid } from "@/features/weddings/MetricGrid";

function AnalyticsLoading() {
  const { text } = useLanguage();
  return (
    <AnalyticsSkeleton heading={text("Loading wedding analytics")} />
  );
}

const WeddingAnalytics = dynamic(
  () => import("@/features/reports/WeddingAnalytics").then((module) => module.WeddingAnalytics),
  {
    loading: () => <AnalyticsLoading />,
  },
);

export function ReportsSection() {
  return (
    <>
      <MetricGrid
        items={[
          { label: "Planning readiness", value: "68%", detail: "+12% this month", tone: "rose" },
          { label: "Budget health", value: "Healthy", detail: "35% remains", tone: "sage" },
          { label: "RSVP rate", value: "76%", detail: "+18 replies this week", tone: "gold" },
          { label: "Task velocity", value: "8 / week", detail: "Ahead of schedule", tone: "blue" },
        ]}
      />
      <WeddingAnalytics />
    </>
  );
}
