"use client";

import { Building2, Heart, Store, type LucideIcon } from "lucide-react";
import { getCountries, isValidPhoneNumber, parsePhoneNumber } from "libphonenumber-js";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import PhoneInput from "react-phone-number-input";
import type { Country } from "react-phone-number-input";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { getBackend } from "@/lib/api/backend";
import type { RegisterInput } from "@/lib/api/contracts";
import { authClient } from "@/lib/auth-client";
import { FieldLabel } from "@/components/forms/FieldLabel";
import { PasswordInput } from "@/components/forms/PasswordInput";

const accountTypes = [
  { value: "Couple", label: "Couple", icon: Heart },
  { value: "Vendor", label: "Vendor / Business", icon: Store },
  { value: "Venue", label: "Venue / Organisation", icon: Building2 },
] as const satisfies ReadonlyArray<{
  value: AccountType;
  label: string;
  icon: LucideIcon;
}>;

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

const registrationSchema = loginSchema
  .extend({
    accountType: z.enum(["Couple", "Venue", "Vendor"]),
    publicBusinessName: z.string().trim().max(160).optional(),
    passwordConfirmation: z.string().min(1, "Please confirm your password."),
    firstName: z.string().trim().optional(),
    lastName: z.string().trim().optional(),
    phoneNumber: z
      .string()
      .trim()
      .refine((value) => isValidPhoneNumber(value), "Enter a valid phone number."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[0-9]/, "Add at least one number.")
      .regex(/[^A-Za-z0-9]/, "Add at least one symbol."),
  })
  .superRefine((values, ctx) => {
    if (values.passwordConfirmation && values.password !== values.passwordConfirmation) {
      ctx.addIssue({ code: "custom", path: ["passwordConfirmation"], message: "Passwords do not match." });
    }
    if (values.accountType !== "Vendor" && (values.firstName?.length ?? 0) < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["firstName"],
        message: "Enter your first name.",
      });
    }
    if (values.accountType !== "Vendor" && (values.lastName?.length ?? 0) < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["lastName"],
        message: "Enter your last name.",
      });
    }
    if (values.accountType === "Vendor" && (values.publicBusinessName?.length ?? 0) < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["publicBusinessName"],
        message: "Enter the business name couples will see.",
      });
    }
  });

type AccountType = "Couple" | "Venue" | "Vendor";

type AuthValues = {
  accountType: AccountType;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  publicBusinessName?: string;
  password: string;
  passwordConfirmation: string;
};

export function AuthForm({
  mode,
  initialNotice,
}: {
  mode: "login" | "register";
  initialNotice?: "account-exists" | "verify-email";
}) {
  const { t, text } = useLanguage();
  const isRegister = mode === "register";
  const [defaultCountry, setDefaultCountry] = useState<Country>("ZA");
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<AuthValues>({
    defaultValues: {
      accountType: "Couple",
      firstName: "",
      lastName: "",
      email: "",
      phoneNumber: "",
      password: "",
      passwordConfirmation: "",
    },
  });

  const selectedAccountType = watch("accountType");

  useEffect(() => {
    if (!isRegister) return;
    fetch("/api/v1/currency")
      .then((response) => response.json())
      .then((value: { country?: string | null }) => {
        if (value.country && getCountries().includes(value.country as Country)) {
          setDefaultCountry(value.country as Country);
        }
      })
      .catch(() => setDefaultCountry("ZA"));
  }, [isRegister]);

  useEffect(() => {
    if (initialNotice === "account-exists") {
      void authClient.signOut();
      toast.error(text("An account already exists with this email. Sign in instead."));
    }
    if (initialNotice === "verify-email") {
      window.location.replace(getRegionalPath("/confirm-email"));
    }
  }, [initialNotice, text]);

  useEffect(() => {
    if (isRegister) return;
    try {
      const email = sessionStorage.getItem("yes-verification-email");
      if (email) {
        setValue("email", email);
        sessionStorage.removeItem("yes-verification-email");
      }
    } catch {
      // Signing in remains possible when storage is unavailable.
    }
  }, [isRegister, setValue]);

  async function submit(values: AuthValues) {
    // Zod remains the single definition of valid input while React Hook Form handles field state.
    const result = (isRegister ? registrationSchema : loginSchema).safeParse(values);
    if (!result.success) {
      result.error.issues.forEach((issue) => {
        const field = issue.path[0] as keyof AuthValues;
        if (field) setError(field, { type: "validate", message: issue.message });
      });
      toast.error(text("Please check the highlighted details."));
      return;
    }

    try {
      let authenticatedRole: string | undefined;
      if (isRegister) {
        const registration = result.data as RegisterInput;
        await getBackend().register({
          accountType: registration.accountType,
          email: registration.email,
          password: registration.password,
          // Vendor signup only requests the public business name; personal names are collected during onboarding.
          ...(registration.accountType === "Vendor"
            ? { publicBusinessName: registration.publicBusinessName }
            : { firstName: registration.firstName, lastName: registration.lastName }),
          phoneNumber: parsePhoneNumber(registration.phoneNumber).number,
        });
        // The server returns success only after Better Auth awaited the verification email send.
        setRegistrationComplete(true);
        setResendMessage(text("Verification email sent! Please check your inbox and follow the link to activate your account."));
        return;
      } else {
        await getBackend().login(result.data);
        // Confirm the cookie-backed session before loading a server-protected dashboard.
        const authenticatedUser = await waitForAuthenticatedSession();
        const platformRoles = await getPlatformRoles();
        authenticatedRole = platformRoles.length ? "PlatformAdmin" : authenticatedUser?.role;
      }
      if (isRegister) {
        window.location.replace(getRegionalPath("/onboarding"));
        return;
      }
      toast.success(text(isRegister ? "Your workspace is ready." : "Welcome back."));
      // A full navigation prevents the dashboard from rendering with a stale RSC session.
      window.location.replace(getPostAuthPath(authenticatedRole));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Authentication failed.";
      // Move verification to its own page without storing a password.
      if (!isRegister && /email[_ ]not[_ ]verified|verify your email/i.test(message)) {
        try {
          sessionStorage.setItem("yes-verification-email", values.email.trim());
        } catch {
          // The confirmation page still accepts an email without storage.
        }
        window.location.assign(getRegionalPath("/confirm-email"));
      } else {
        toast.error(text(message));
      }
    }
  }

  async function requestVerification(email: string) {
    if (!loginSchema.shape.email.safeParse(email).success) {
      setError("email", { type: "validate", message: "Enter a valid email address." });
      setResendMessage(text("Enter your email address to request a verification link."));
      return;
    }
    setResendBusy(true);
    setResendMessage("");
    try {
      const result = await authClient.sendVerificationEmail({ email, callbackURL: "/api/v1/auth/complete" });
      setResendMessage(result.error
        ? text("We could not send a verification link just now. Please try again.")
        : text(isRegister
          ? "Verification email sent! Please check your inbox and follow the link to activate your account."
          : "If this account needs verification, a new link has been sent."));
    } catch {
      setResendMessage(text("We could not send a verification link just now. Please try again."));
    } finally {
      setResendBusy(false);
    }
  }

  async function resendVerification() {
    await requestVerification(watch("email").trim());
  }

  if (registrationComplete) {
    return (
      <section className="panel section-stack" aria-live="polite">
        <p className="eyebrow">{text("One last step")}</p>
        <h2>{text("Verification email sent")}</h2>
        <p>{text("Please check your inbox and follow the link to activate your account.")}</p>
        <p>{text("We sent the link to")} <strong>{watch("email")}</strong>.</p>
        <Button disabled={resendBusy} onClick={() => void resendVerification()} type="button">
          {text(resendBusy ? "Sending…" : "Resend verification email")}
        </Button>
        {resendMessage ? <p role="status">{resendMessage}</p> : null}
      </section>
    );
  }

  async function socialSignIn(provider: "google" | "facebook") {
    if (isRegister) {
      document.cookie = `yes-pending-account-type=${selectedAccountType}; Path=/; Max-Age=86400; SameSite=Lax`;
      document.cookie = `yes-auth-intent=register:${provider}:${Date.now()}; Path=/; Max-Age=600; SameSite=Lax`;
    }
    const callbackURL = isRegister
      ? `/api/v1/auth/complete?accountType=${encodeURIComponent(selectedAccountType)}`
      : "/api/v1/auth/complete";
    const result = await authClient.signIn.social({
      provider,
      callbackURL,
    });
    if (result?.error) {
      toast.error(
        provider === "google"
          ? text(
              "If you already created an account with this email, sign in with your password, verify your email, then connect Google from Settings → Security.",
            )
          : text(result.error.message ?? "Authentication failed."),
      );
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit(submit)} noValidate>
      {isRegister && (
        <fieldset className="grid gap-2 border-0 p-0">
          <legend>
            <FieldLabel required>{text("Account type")}</FieldLabel>
          </legend>
          <div className="role-picker">
            {accountTypes.map(({ value, label, icon: Icon }) => (
              <button
                aria-pressed={selectedAccountType === value}
                className={cn(selectedAccountType === value && "selected")}
                type="button"
                key={value}
                onClick={() => setValue("accountType", value, { shouldValidate: true })}
              >
                <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
                {text(label)}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {isRegister && selectedAccountType !== "Vendor" && (
        <div className="form-row">
          <label>
            <FieldLabel required>{t("auth.firstName")}</FieldLabel>
            <input
              {...register("firstName")}
              id="auth-first-name"
              name="firstName"
              aria-invalid={Boolean(errors.firstName)}
              placeholder="Alex"
              autoComplete="given-name"
              required
            />
            {errors.firstName && (
              <small className="form-error">{text(errors.firstName.message ?? "")}</small>
            )}
          </label>
          <label>
            <FieldLabel required>{t("auth.lastName")}</FieldLabel>
            <input
              {...register("lastName")}
              id="auth-last-name"
              name="lastName"
              aria-invalid={Boolean(errors.lastName)}
              placeholder="Morgan"
              autoComplete="family-name"
              required
            />
            {errors.lastName && (
              <small className="form-error">{text(errors.lastName.message ?? "")}</small>
            )}
          </label>
        </div>
      )}

      {isRegister && selectedAccountType === "Vendor" && (
        <label>
          <FieldLabel required>{text("Business name")}</FieldLabel>
          <input
            {...register("publicBusinessName")}
            id="auth-business-name"
            autoComplete="organization"
            maxLength={160}
            aria-invalid={Boolean(errors.publicBusinessName)}
            required
          />
        </label>
      )}

      <label>
        <FieldLabel required>{t("auth.email")}</FieldLabel>
        <input
          {...register("email")}
          id="auth-email"
          name="email"
          aria-invalid={Boolean(errors.email)}
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          required
        />
        {errors.email && <small className="form-error">{text(errors.email.message ?? "")}</small>}
      </label>

      {isRegister && (
        <label>
          <FieldLabel required>{t("auth.phone")}</FieldLabel>
          <Controller
            control={control}
            name="phoneNumber"
            render={({ field }) => (
              <PhoneInput
                {...field}
                id="auth-phone-number"
                name="phoneNumber"
                className="phone-input"
                defaultCountry={defaultCountry}
                international
                countryCallingCodeEditable={false}
                aria-invalid={Boolean(errors.phoneNumber)}
                autoComplete="tel"
                required
                onChange={(value) => field.onChange(value ?? "")}
              />
            )}
          />
          {errors.phoneNumber && (
            <small className="form-error">{text(errors.phoneNumber.message ?? "")}</small>
          )}
        </label>
      )}

      <label>
        <span className="label-row">
          <FieldLabel required>{t("auth.password")}</FieldLabel>
          {!isRegister && <Link href="/forgot-password">{t("auth.forgot")}</Link>}
        </span>
        <PasswordInput
          {...register("password")}
          id="auth-password"
          name="password"
          aria-invalid={Boolean(errors.password)}
          placeholder="••••••••••••"
          autoComplete={isRegister ? "new-password" : "current-password"}
          required
        />
        {errors.password && (
          <small className="form-error">{text(errors.password.message ?? "")}</small>
        )}
      </label>

      {isRegister && (
        <>
          <p className="form-hint">{text("Use at least 8 characters with a number and a symbol.")}</p>
          <label>
            <FieldLabel required>{text("Confirm password")}</FieldLabel>
            <PasswordInput
              {...register("passwordConfirmation")}
              id="auth-password-confirmation"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.passwordConfirmation)}
              aria-describedby={errors.passwordConfirmation ? "auth-password-confirmation-error" : undefined}
              required
            />
            {errors.passwordConfirmation && (
              <small className="form-error" id="auth-password-confirmation-error" role="alert">
                {text(errors.passwordConfirmation.message ?? "")}
              </small>
            )}
          </label>
        </>
      )}

      <Button disabled={isSubmitting} fullWidth type="submit">
        {isRegister ? t("auth.create") : t("auth.continue")}
        <span aria-hidden="true">→</span>
      </Button>

      <div className="form-divider">
        <span>{text("or continue with")}</span>
      </div>
      <div className="social-row">
        <Button type="button" variant="secondary" onClick={() => void socialSignIn("google")}>
          <span className="font-bold text-[#EA4335]" aria-hidden="true">
            G
          </span>
          Google
        </Button>
        <Button type="button" variant="secondary" onClick={() => void socialSignIn("facebook")}>
          <span className="font-bold text-[#1877F2]" aria-hidden="true">
            f
          </span>
          Facebook
        </Button>
      </div>

      <p className="auth-switch">
        {isRegister ? t("auth.account") : t("auth.new")}{" "}
        <Link href={isRegister ? "/login" : "/register"}>
          {isRegister ? t("auth.signIn") : t("auth.createAccount")}
        </Link>
      </p>
    </form>
  );
}

async function waitForAuthenticatedSession() {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const session = await authClient.getSession();
    if (session.data?.user) return session.data.user;
    await new Promise((resolve) => window.setTimeout(resolve, 150 * (attempt + 1)));
  }
  throw new Error("Sign-in completed, but the session could not be confirmed. Please try again.");
}

async function getPlatformRoles() {
  const response = await fetch("/api/v1/me", { cache: "no-store" });
  if (!response.ok) return [] as string[];
  const profile = (await response.json()) as { platformRoles?: unknown };
  return Array.isArray(profile.platformRoles)
    ? profile.platformRoles.filter((role): role is string => typeof role === "string")
    : [];
}

function getPostAuthPath(role?: string) {
  const destination =
    role === "SystemAdmin" || role === "SuperAdmin" || role === "PlatformAdmin"
      ? "/admin"
      : role === "Vendor" || role === "Venue"
        ? "/vendor"
        : "/dashboard";
  return getRegionalPath(destination);
}

function getRegionalPath(destination: string) {
  const regionalPrefix = window.location.pathname.match(/^\/[a-z]{2}(?=\/|$)/)?.[0] ?? "";
  return `${regionalPrefix}${destination}`;
}
