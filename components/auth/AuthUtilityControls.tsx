"use client";

import { Moon, Sun } from "lucide-react";
import { usePathname } from "next/navigation";
import { Brand } from "@/components/ui/Brand";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useTheme } from "@/components/providers/ThemeProvider";

export function AuthUtilityControls() {
  const { text } = useLanguage();
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const darkMode = resolvedTheme === "dark";

  return (
    <>
      {(pathname.endsWith("/login") || pathname.endsWith("/register") || pathname.endsWith("/confirm-email")) && (
        <div className={pathname.endsWith("/register") ? "auth-login-brand auth-register-brand" : "auth-login-brand"}><Brand /></div>
      )}
    <div className="auth-utility-controls" aria-label={text("Display preferences")}>
      <LanguageSwitcher compact />
      <button
        aria-label={text(darkMode ? "Use light theme" : "Use dark theme")}
        className="icon-button"
        onClick={() => setTheme(darkMode ? "light" : "dark")}
        type="button"
      >
        {darkMode ? <Sun size={17} /> : <Moon size={17} />}
      </button>
    </div>
    </>
  );
}
