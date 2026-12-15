// Purpose: implements app/(dashboard)/layout.tsx for the Yes Planner web application.
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { getAuthorizedSession } from "@/lib/auth/session";
import { loadDashboardData } from "@/lib/dashboard/server";
import { redirect } from "next/navigation";
import { mongoDb } from "@/lib/mongodb";
import { offersWeddingPlanning } from "@/lib/vendors/services";
import { getPlatformAccess } from "@/lib/auth/platform-admin";
import { permissionsForPlatformRoles } from "@/lib/auth/platform-permissions";
import { getSapphireAccess } from "@/lib/assistant/access";

export const metadata = { robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const demoMode = (process.env.NEXT_PUBLIC_DATA_SOURCE ?? "api") === "demo";
  const session = demoMode ? undefined : await getAuthorizedSession();
  if (!demoMode && !session) redirect("/login");
  const verifiedSession = session?.user.emailVerified === true ? session : undefined;
  const assistantAccess = verifiedSession ? await getSapphireAccess(verifiedSession) : null;
  const shellData = verifiedSession ? await loadDashboardData(verifiedSession) : undefined;
  const platformPermissions = verifiedSession
    ? (await getPlatformAccess(verifiedSession)).permissions
    : demoMode
      ? permissionsForPlatformRoles(["SuperAdmin"])
      : [];
  const businessProfile =
    verifiedSession && verifiedSession.user.role === "Vendor"
      ? await mongoDb
          .collection("vendorProfiles")
          .findOne({ ownerUserId: verifiedSession.user.id }, { projection: { services: 1 } })
      : null;
  const plannerEligible =
    verifiedSession?.user.role === "Vendor" && offersWeddingPlanning(businessProfile?.services);
  return (
    <AppShell
      plannerEligible={plannerEligible}
      shellData={shellData}
      platformPermissions={platformPermissions}
      assistantAccess={assistantAccess}
      assistantConfigured={Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL)}
      assistantVisible={Boolean(verifiedSession)}
    >
      {children}
    </AppShell>
  );
}
