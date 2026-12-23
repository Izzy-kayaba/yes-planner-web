// Purpose: implements features/weddings/WeddingWorkspaceHeader.tsx for the Yes Planner web application.
import { currentWedding } from "@/lib/demo-data";
import type { WeddingProfile } from "@/lib/dashboard/types";
import { getTextTranslator } from "@/lib/i18n-server";
import { getInitials } from "@/lib/initials";
import type { PlatformRole } from "@/lib/auth/roles";
import { getLocale } from "next-intl/server";
import { daysUntil, formatDisplayDate } from "@/lib/date-time";

export async function WeddingWorkspaceHeader({
  access,
  wedding,
  role,
}: {
  access?: "Owner" | "FullManager" | "Vendor";
  wedding?: Pick<WeddingProfile, "displayName" | "weddingDate"> | null;
  role?: PlatformRole;
}) {
  const text = await getTextTranslator();
  const locale = await getLocale();
  const language = locale === "fr" ? "fr" : "en";
  const demoMode = (process.env.NEXT_PUBLIC_DATA_SOURCE ?? "api") === "demo";
  const displayName = demoMode ? currentWedding.partnerNames : (wedding?.displayName ?? "");
  const date = demoMode ? currentWedding.date : (wedding?.weddingDate ?? "");
  const displayDate = formatDisplayDate(date, language);
  const daysRemaining = date ? daysUntil(date) : null;

  return (
    <div className="wedding-workspace-header flex min-w-0 items-center justify-between gap-4">
      <div className="flex items-center gap-2.5">
        <span className="grid size-11 place-items-center rounded-full bg-yes-blush font-display text-sm text-yes-wine">
          <span className="inline-flex items-baseline gap-0.5 leading-none">
            {getInitials(displayName)}
          </span>
        </span>
        <div className="m-0 grid gap-0.5">
          <h1 className="m-0 font-display text-sm font-normal">{displayName || text("Wedding overview")}</h1>
          <small className="text-[11px] text-yes-muted">
            {displayDate}
          </small>
        </div>
      </div>
      <div className="ms-auto flex shrink-0 items-center gap-4">
        {daysRemaining !== null && (
          <span className="wedding-header-countdown">
            <strong>{daysRemaining}</strong> {text("days to go")}
          </span>
        )}
        <span className="rounded-full border border-yes-line px-2.5 py-1.5 text-[11px] font-extrabold text-yes-muted max-md:hidden">
          {text(
            role === "Venue"
              ? "Venue viewer"
              : access === "FullManager"
                ? "Wedding planner"
                : role === "Vendor"
                  ? "Vendor collaborator"
                  : "Wedding owner",
          )}
        </span>
      </div>
    </div>
  );
}
