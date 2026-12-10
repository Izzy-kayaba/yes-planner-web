// Purpose: implements app/(dashboard)/settings/page.tsx for the Yes Planner web application.
import type { Metadata } from "next";
import { SettingsPanel } from "@/features/settings/SettingsPanel";
import { requirePageRole } from "@/lib/auth/session";
import { getTextTranslator } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const text = await getTextTranslator();
  return { title: text("Settings") };
}

export default async function SettingsPage() {
  const session = await requirePageRole(undefined, { allowUnpaidPlan: true });
  return <SettingsPanel accountType={session.user.accountType} />;
}
