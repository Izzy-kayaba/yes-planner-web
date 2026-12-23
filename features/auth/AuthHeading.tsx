"use client";
// Purpose: implements features/auth/AuthHeading.tsx for the Yes Planner web application.

import { useLanguage } from "@/components/providers/LanguageProvider";

export function AuthHeading({ mode }: { mode: "login" | "register" }) {
  const { t } = useLanguage();
  const register = mode === "register";

  return (
    <>
      <div className="mb-4 hidden items-center justify-between gap-4 min-[915px]:flex">
        <div>
          <span className="hidden min-[915px]:block">
            <p className="eyebrow mb-0">{t(register ? "auth.registerEyebrow" : "auth.welcome")}</p>
          </span>
        </div>
      </div>

      <p className="eyebrow min-[915px]:hidden">
        {t(register ? "auth.registerEyebrow" : "auth.welcome")}
      </p>
      <h2>{t(register ? "auth.registerTitle" : "auth.loginTitle")}</h2>
      <p className="auth-intro">{t(register ? "auth.registerIntro" : "auth.loginIntro")}</p>
    </>
  );
}
