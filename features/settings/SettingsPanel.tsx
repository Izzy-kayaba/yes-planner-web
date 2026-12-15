"use client";
// Purpose: implements features/settings/SettingsPanel.tsx for the Yes Planner web application.

import {
  BellRing,
  CalendarDays,
  Check,
  Cloud,
  CreditCard,
  KeyRound,
  Mail,
  MessageSquareText,
  MonitorSmartphone,
  ShieldCheck,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { isValidPhoneNumber } from "libphonenumber-js";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import PhoneInput from "react-phone-number-input";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { currencyLabel, type SupportedCurrency } from "@/lib/currency";
import { PageHeader } from "@/components/ui/PageHeader";
import { apiRequest } from "@/lib/api/client";
import { authClient } from "@/lib/auth-client";
import type { AccountType } from "@/lib/auth/roles";
import { cn } from "@/lib/cn";
import { FieldLabel } from "@/components/forms/FieldLabel";
import { ReleaseUpdatePreference } from "./ReleaseUpdatePreference";
import { BillingClient } from "@/features/billing/BillingClient";

const tabs = [
  ["profile", "settings.profile"],
  ["notifications", "settings.notifications"],
  ["language", "settings.language"],
  ["security", "settings.security"],
  ["connections", "settings.connections"],
  ["billing", "settings.billing"],
] as const;

type Preference = {
  description: string;
  icon: LucideIcon;
  id: string;
  label: string;
};

const notificationPreferences: Preference[] = [
  {
    id: "task-reminders",
    label: "Task reminders",
    description: "Weekly planning tasks and approaching due dates",
    icon: BellRing,
  },
  {
    id: "rsvp-updates",
    label: "RSVP updates",
    description: "Guest replies and dietary changes",
    icon: Mail,
  },
  {
    id: "vendor-requests",
    label: "Vendor request updates",
    description: "Status changes from vendors you asked to work with",
    icon: MessageSquareText,
  },
  {
    id: "payment-reminders",
    label: "Payment reminders",
    description: "Upcoming deposits and final balances",
    icon: CreditCard,
  },
];

const securityPreferences: Preference[] = [
  {
    id: "sign-in-alerts",
    label: "Sign-in alerts",
    description: "Get an email when a new device signs in",
    icon: Smartphone,
  },
  {
    id: "two-step-verification",
    label: "Two-step verification",
    description: "Require a second check when signing in",
    icon: KeyRound,
  },
  {
    id: "remember-device",
    label: "Remember this device",
    description: "Skip extra checks on this trusted browser",
    icon: ShieldCheck,
  },
];

const connectionPreferences: Preference[] = [
  {
    id: "google-calendar",
    label: "Google Calendar",
    description: "Sync appointments and planning milestones",
    icon: CalendarDays,
  },
  {
    id: "google-drive",
    label: "Google Drive",
    description: "Attach contracts and inspiration files",
    icon: Cloud,
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    description: "Receive authorised workspace updates on WhatsApp",
    icon: MessageSquareText,
  },
];

export function SettingsPanel({ accountType }: { accountType: AccountType | null }) {
  const router = useRouter();
  const { t, text } = useLanguage();
  const { data: session } = authClient.useSession();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const active = tabs.some(([id]) => id === tabParam)
    ? (tabParam as (typeof tabs)[number][0])
    : "profile";
  const [profile, setProfile] = useState({
    firstName: "",
    lastName: "",
    email: "",
    emailUnavailable: false,
    phoneNumber: "",
    currency: "USD" as "USD" | "ZAR",
    currencyPreferenceSet: false,
    whatsappNotifications: false,
    emailVerified: false,
    linkedProviders: [] as string[],
    hasPassword: false,
  });
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);

  useEffect(() => {
    if ((process.env.NEXT_PUBLIC_DATA_SOURCE ?? "api") === "demo") {
      try {
        const stored = window.localStorage.getItem("yes-planner-profile");
        if (stored) {
          const saved = JSON.parse(stored) as Partial<typeof profile> & { phone?: string };
          setProfile((current) => ({
            ...current,
            ...saved,
            phoneNumber: saved.phoneNumber ?? saved.phone ?? "",
          }));
        }
      } catch {
        toast.error(text("Saved profile settings could not be loaded."));
      }
      return;
    }
    apiRequest<typeof profile>("/api/v1/me")
      .then((saved) => {
        setProfile(saved);
      })
      .catch((error: Error) => toast.error(text(error.message)));
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidPhoneNumber(profile.phoneNumber)) {
      toast.error(text("Enter a valid phone number."));
      return;
    }
    try {
      if ((process.env.NEXT_PUBLIC_DATA_SOURCE ?? "api") === "demo") {
        const savedProfile = { ...profile };
        window.localStorage.setItem("yes-planner-profile", JSON.stringify(savedProfile));
        setProfile(savedProfile);
      } else {
        const saved = await apiRequest<typeof profile>("/api/v1/me", {
          method: "PATCH",
          body: JSON.stringify(profile),
        });
        setProfile(saved);
        router.refresh();
      }
      toast.success(text("Profile settings saved."));
    } catch (error) {
      toast.error(
        text(error instanceof Error ? error.message : "Profile settings could not be saved."),
      );
    }
  }

  function updateProfile<K extends keyof typeof profile>(field: K, value: (typeof profile)[K]) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword.length < 8 || !/[0-9]/.test(newPassword) || !/[^A-Za-z0-9]/.test(newPassword)) {
      toast.error(text("Use at least 8 characters with a number and a symbol."));
      return;
    }
    setPasswordSaving(true);
    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if ("error" in result && result.error)
        throw new Error(text(result.error.message ?? "Password could not be saved."));
      setCurrentPassword("");
      setNewPassword("");
      setProfile((current) => ({ ...current, hasPassword: true }));
      toast.success(text("Password changed."));
    } catch (error) {
      toast.error(text(error instanceof Error ? error.message : "Password could not be saved."));
    } finally {
      setPasswordSaving(false);
    }
  }

  async function sendVerificationEmail() {
    const result = await authClient.sendVerificationEmail({
      email: profile.email,
      callbackURL: `${window.location.origin}/settings`,
    });
    if (result.error) {
      toast.error(text(result.error.message ?? "Verification email could not be sent."));
      return;
    }
    toast.success(text("Verification email sent. Check your inbox."));
  }

  return (
    <div className="section-stack settings-page">
      <PageHeader
        eyebrow={t("settings.account")}
        title={t("settings.title")}
        description={t("settings.intro")}
      />
      <section className="settings-layout">
        <nav aria-label={t("settings.title")}>
          {tabs
            .filter(
              ([id]) =>
                id !== "billing" ||
                accountType === "Couple" ||
                accountType === "Vendor" ||
                accountType === "Venue",
            )
            .map(([id, key]) => (
              <button
                className={cn(active === id && "active")}
                onClick={() => router.push(`/settings?tab=${id}`, { scroll: false })}
                type="button"
                key={id}
              >
                {id === "billing" ? text("Billing") : t(key)}
              </button>
            ))}
        </nav>
        <article className="panel settings-form">
          {active === "profile" && (
            <form className="grid gap-4" onSubmit={saveProfile}>
              <div className="settings-heading">
                <div className="avatar avatar-large">
                  {profile.firstName[0]}
                  {profile.lastName[0]}
                </div>
                <div>
                  <h3>{text("Profile information")}</h3>
                  <p>
                    {text("This information is visible to people sharing a workspace with you.")}
                  </p>
                </div>
              </div>
              <div className="form-row">
                <label>
                  <FieldLabel required>{t("auth.firstName")}</FieldLabel>
                  <input
                    id="settings-first-name"
                    name="firstName"
                    onChange={(event) => updateProfile("firstName", event.target.value)}
                    required
                    value={profile.firstName}
                  />
                </label>
                <label>
                  <FieldLabel required>{t("auth.lastName")}</FieldLabel>
                  <input
                    id="settings-last-name"
                    name="lastName"
                    onChange={(event) => updateProfile("lastName", event.target.value)}
                    required
                    value={profile.lastName}
                  />
                </label>
              </div>
              <label>
                <FieldLabel required>{t("auth.email")}</FieldLabel>
                {profile.emailUnavailable ? (
                  <div className="settings-readonly-select" role="status">
                    <span>{text("Facebook account email was not provided")}</span>
                  </div>
                ) : (
                  <input
                    id="settings-email"
                    name="email"
                    readOnly
                    required
                    type="email"
                    value={profile.email}
                  />
                )}
              </label>
              <label className="settings-checkbox-row">
                <span className="settings-row-copy">
                  <span className="settings-row-icon" aria-hidden="true">
                    <MessageSquareText size={17} strokeWidth={1.8} />
                  </span>
                  <span>
                    <strong>{text("WhatsApp notifications")}</strong>
                    <small>
                      {text("Receive important workspace and vendor-request updates on WhatsApp.")}
                    </small>
                  </span>
                </span>
                <input
                  className="settings-checkbox size-4"
                  id="settings-whatsapp-notifications"
                  name="whatsappNotifications"
                  checked={profile.whatsappNotifications}
                  onChange={(event) => updateProfile("whatsappNotifications", event.target.checked)}
                  type="checkbox"
                />
              </label>
              <label>
                <FieldLabel required>{t("auth.phone")}</FieldLabel>
                <PhoneInput
                  className="phone-input"
                  defaultCountry="ZA"
                  id="settings-phone-number"
                  name="phoneNumber"
                  international
                  countryCallingCodeEditable={false}
                  onChange={(value) => updateProfile("phoneNumber", value ?? "")}
                  value={profile.phoneNumber}
                  required
                />
              </label>
              <div className="settings-actions">
                {session?.user.role === "Couple" && (
                  <Link className="button button-secondary" href="/onboarding">
                    {text("Edit wedding details")}
                  </Link>
                )}
                <button className="button button-primary" type="submit">
                  {t("common.save")}
                </button>
              </div>
            </form>
          )}

          {active === "language" && (
            <div className="grid gap-5">
              <div>
                <h3>{t("settings.language")}</h3>
                <p className="mt-2 text-sm text-yes-muted">
                  {text("Choose your language and currency.")}
                </p>
              </div>
              <section className="grid gap-3 border-t border-yes-line pt-5">
                <div>
                  <FieldLabel required>{text("Display currency")}</FieldLabel>
                  <div
                    aria-disabled="true"
                    className="settings-readonly-select settings-currency-select"
                    id="settings-currency"
                    role="status"
                  >
                    <span>{text(currencyLabel(profile.currency as SupportedCurrency))}</span>
                    <Check aria-hidden="true" size={15} />
                  </div>
                  <small className="form-hint">
                    {text(
                      profile.currencyPreferenceSet
                        ? "This currency is locked for this account."
                        : "This is your location-based default. Confirm it during onboarding.",
                    )}
                  </small>
                  {!profile.currencyPreferenceSet && (
                    <Link className="text-sm text-yes-burgundy underline" href="/onboarding">
                      {text("Confirm currency during onboarding")}
                    </Link>
                  )}
                </div>
              </section>
              <LanguageSwitcher />
            </div>
          )}

          {active === "notifications" && (
            <>
              <PreferenceList items={notificationPreferences} storageKey="notifications" />
              {(process.env.NEXT_PUBLIC_DATA_SOURCE ?? "api") !== "demo" && (
                <ReleaseUpdatePreference />
              )}
            </>
          )}
          {active === "security" && (
            <div className="grid gap-6">
              <section className="grid gap-4">
                <div className="security-methods-header">
                  <h3>{text("Sign-in methods")}</h3>
                  <span
                    className={cn(
                      "security-email-badge",
                      profile.emailVerified ? "is-verified" : "is-unverified",
                    )}
                  >
                    {profile.emailVerified && <Check aria-hidden="true" size={14} />}
                    {text(profile.emailVerified ? "Email verified" : "Email not verified")}
                  </span>
                </div>
                <div className="security-provider-section">
                  <p className="text-sm text-yes-muted">{text("Connected accounts")}</p>
                  {profile.linkedProviders.length ? (
                    <div className="security-provider-list">
                      {profile.linkedProviders.map((provider) => (
                        <span className="security-provider-chip" key={provider}>
                          <SignInProviderIcon provider={provider.toLowerCase()} />
                          {text(
                            provider === "google"
                              ? "Google"
                              : provider === "facebook"
                                ? "Facebook"
                                : provider,
                          )}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="security-provider-empty">
                      {text("No social accounts connected")}
                    </p>
                  )}
                </div>
                {!profile.emailVerified &&
                  (process.env.NEXT_PUBLIC_DATA_SOURCE ?? "api") !== "demo" && (
                    <button
                      className="button button-secondary w-fit"
                      onClick={() => void sendVerificationEmail()}
                      type="button"
                    >
                      {text("Send verification email")}
                    </button>
                  )}
              </section>
              {profile.hasPassword && (
                <form className="grid gap-4 border-t border-yes-line pt-5" onSubmit={savePassword}>
                  <div>
                    <h3>{text("Change password")}</h3>
                    <p className="mt-2 text-sm text-yes-muted">
                      {text("Update the password used to sign in to this account.")}
                    </p>
                  </div>
                  <label>
                    <FieldLabel required>{text("Current password")}</FieldLabel>
                    <input
                      autoComplete="current-password"
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      required
                      type="password"
                      value={currentPassword}
                    />
                  </label>
                  <label>
                    <FieldLabel required>{text("New password")}</FieldLabel>
                    <input
                      autoComplete="new-password"
                      onChange={(event) => setNewPassword(event.target.value)}
                      required
                      type="password"
                      value={newPassword}
                    />
                  </label>
                  <button
                    className="button button-primary w-fit"
                    disabled={passwordSaving}
                    type="submit"
                  >
                    {text("Change password")}
                  </button>
                </form>
              )}
              <PreferenceList items={securityPreferences} storageKey="security" />
            </div>
          )}
          {active === "connections" && (
            <PreferenceList
              className="self-start"
              items={connectionPreferences.filter(
                (item) => profile.linkedProviders.includes("google") || item.id === "whatsapp",
              )}
              notice={
                profile.linkedProviders.includes("google")
                  ? undefined
                  : {
                      icon: Cloud,
                      label: "Google connections",
                      description:
                        "Connect Google during sign-in to use Google Calendar and Google Drive connections.",
                    }
              }
              storageKey="whatsapp-connection"
            />
          )}
          {active === "billing" &&
            (accountType === "Couple" || accountType === "Vendor" || accountType === "Venue") && (
              <BillingClient accountType={accountType} embedded />
            )}
        </article>
      </section>
    </div>
  );
}

function PreferenceNotice({
  description,
  icon: Icon,
  label,
}: {
  description: string;
  icon: LucideIcon;
  label: string;
}) {
  const { text } = useLanguage();

  return (
    <div className="settings-checkbox-row settings-checkbox-row-static">
      <span className="settings-row-copy">
        <span className="settings-row-icon" aria-hidden="true">
          <Icon size={17} strokeWidth={1.8} />
        </span>
        <span>
          <strong>{text(label)}</strong>
          <small>{text(description)}</small>
        </span>
      </span>
    </div>
  );
}

function PreferenceList({
  className,
  items,
  notice,
  storageKey,
}: {
  className?: string;
  items: Preference[];
  notice?: Omit<Preference, "id">;
  storageKey: string;
}) {
  // Store browser-only toggles separately by group so security and connection preferences cannot overwrite each other.
  const { text } = useLanguage();
  const key = `yes-planner-settings-${storageKey}`;
  const [enabled, setEnabled] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(key);
      if (stored) setEnabled(JSON.parse(stored));
    } catch {
      toast.error(text("Saved preferences could not be loaded."));
    }
  }, [key]);

  function updatePreference(item: Preference, value: boolean) {
    // Persist immediately because these preferences are local presentation controls, not account permissions.
    setEnabled((current) => {
      const next = { ...current, [item.id]: value };
      window.localStorage.setItem(key, JSON.stringify(next));
      return next;
    });
    toast.success(`${text(item.label)} ${text(value ? "enabled" : "disabled")}.`);
  }

  return (
    <div className={cn("settings-preference-list", className)}>
      {notice && <PreferenceNotice {...notice} />}
      {items.map((item) => (
        <label className="settings-checkbox-row" key={item.id}>
          <span className="settings-row-copy">
            <span className="settings-row-icon" aria-hidden="true">
              <item.icon size={17} strokeWidth={1.8} />
            </span>
            <span>
              <strong>{text(item.label)}</strong>
              <small>{text(item.description)}</small>
            </span>
          </span>
          <input
            className="settings-checkbox size-4"
            id={`${storageKey}-${item.id}`}
            name={`${storageKey}-${item.id}`}
            type="checkbox"
            checked={Boolean(enabled[item.id])}
            onChange={(event) => updatePreference(item, event.target.checked)}
          />
        </label>
      ))}
    </div>
  );
}

function SignInProviderIcon({ provider }: { provider: string }) {
  if (provider === "google") {
    return (
      <svg aria-hidden="true" focusable="false" viewBox="0 0 48 48">
        <path
          fill="#4285F4"
          d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11a9.4 9.4 0 0 1-4.1 6.2v5h6.6c3.9-3.6 6.1-8.8 6.1-14.8Z"
        />
        <path
          fill="#34A853"
          d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.2A20 20 0 0 0 24 44Z"
        />
        <path fill="#FBBC05" d="M12.6 27.8a12 12 0 0 1 0-7.6V15H5.8a20 20 0 0 0 0 18Z" />
        <path
          fill="#EA4335"
          d="M24 11.8c3 0 5.7 1 7.8 3.1l5.8-5.8A19.5 19.5 0 0 0 24 4 20 20 0 0 0 5.8 15l6.8 5.2c1.6-4.8 6.1-8.4 11.4-8.4Z"
        />
      </svg>
    );
  }
  if (provider === "facebook") {
    return (
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
        <path
          fill="#1877F2"
          d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.3c0-3 1.8-4.7 4.5-4.7 1.3 0 2.6.2 2.6.2v2.9h-1.5c-1.5 0-2 .9-2 1.9V12H17l-.5 3.5h-2.8v8.4A12 12 0 0 0 24 12Z"
        />
      </svg>
    );
  }
  return <Cloud aria-hidden="true" size={18} />;
}
