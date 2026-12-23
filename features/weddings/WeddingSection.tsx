"use client";
// Purpose: implements features/weddings/WeddingSection.tsx for the Yes Planner web application.

import { Heart } from "lucide-react";
import { useState, type ComponentType } from "react";
import { useParams } from "next/navigation";
import { WorkspaceReadyContext } from "@/components/ui/WorkspaceLoadNotice";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { WeddingToolHeader } from "@/features/weddings/WeddingToolHeader";
import { BookingsSection } from "@/features/weddings/sections/BookingsSection";
import { BudgetSection } from "@/features/weddings/sections/BudgetSection";
import { DocumentsSection } from "@/features/weddings/sections/DocumentsSection";
import { FoodSection } from "@/features/weddings/sections/FoodSection";
import { GuestsSection } from "@/features/weddings/sections/GuestsSection";
import { PaymentsSection } from "@/features/weddings/sections/PaymentsSection";
import { ReportsSection } from "@/features/weddings/sections/ReportsSection";
import { SeatingSection } from "@/features/weddings/sections/SeatingSection";
import { TasksSection } from "@/features/weddings/sections/TasksSection";
import { TimelineSection } from "@/features/weddings/sections/TimelineSection";
import { VendorsSection } from "@/features/weddings/sections/VendorsSection";
import { WeddingPublicationSection } from "@/features/weddings/sections/WeddingPublicationSection";

const sections: Record<string, ComponentType> = {
  guests: GuestsSection,
  budget: BudgetSection,
  tasks: TasksSection,
  vendors: VendorsSection,
  timeline: TimelineSection,
  seating: SeatingSection,
  "food-drinks": FoodSection,
  documents: DocumentsSection,
  bookings: BookingsSection,
  payments: PaymentsSection,
  reports: ReportsSection,
  website: WeddingPublicationSection,
};

export function WeddingSection({ section }: { section: string }) {
  const { weddingId } = useParams<{ weddingId?: string }>();
  return <WeddingSectionContent key={`${weddingId ?? ""}:${section}`} section={section} />;
}

function WeddingSectionContent({ section }: { section: string }) {
  const { text } = useLanguage();
  const [ready, setReady] = useState(false);
  const Section = Object.hasOwn(sections, section) ? sections[section] : undefined;

  return (
    <WorkspaceReadyContext.Provider value={setReady}>
    <div className="section-stack">
      <WeddingToolHeader section={section} loading={!ready} />
      {Section ? (
        <Section />
      ) : (
        <div className="panel empty-state">
          <Heart size={30} />
          <h3>{text("This space is ready for your plans")}</h3>
          <p>{text("Choose a wedding module above to continue.")}</p>
        </div>
      )}
    </div>
    </WorkspaceReadyContext.Provider>
  );
}
