"use client";
// Purpose: implements features/auth/ProfileCompletionForm.tsx for the Yes Planner web application.

import { getCountries, isValidPhoneNumber } from "libphonenumber-js";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import PhoneInput from "react-phone-number-input";
import type { Country } from "react-phone-number-input";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api/client";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { FieldLabel } from "@/components/forms/FieldLabel";

export function ProfileCompletionForm({
  firstName: initialFirstName,
  lastName: initialLastName,
  phoneNumber: initialPhoneNumber = "",
  requiresBusinessName = false,
}: {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  requiresBusinessName?: boolean;
}) {
  const router = useRouter();
  const { text } = useLanguage();
  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState(initialLastName);
  const [phoneNumber, setPhoneNumber] = useState(initialPhoneNumber);
  const [publicBusinessName, setPublicBusinessName] = useState("");
  const [saving, setSaving] = useState(false);
  const [defaultCountry, setDefaultCountry] = useState<Country>("ZA");
  useEffect(() => {
    fetch("/api/v1/currency")
      .then((response) => response.json())
      .then((value: { country?: string | null }) => {
        if (value.country && getCountries().includes(value.country as Country))
          setDefaultCountry(value.country as Country);
      })
      .catch(() => setDefaultCountry("ZA"));
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidPhoneNumber(phoneNumber)) {
      toast.error(text("Enter a valid phone number."));
      return;
    }
    setSaving(true);
    try {
      await apiRequest("/api/v1/me", {
        method: "PATCH",
        body: JSON.stringify({
          firstName,
          lastName,
          phoneNumber,
          ...(requiresBusinessName ? { publicBusinessName } : {}),
        }),
      });
      toast.success(text("Profile saved."));
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      toast.error(text(error instanceof Error ? error.message : "Profile could not be saved."));
    } finally {
      setSaving(false);
    }
  }
  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="form-row">
        <label>
          <FieldLabel required>{text("First name")}</FieldLabel>
          <input
            id="profile-first-name"
            name="firstName"
            required
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
          />
        </label>
        <label>
          <FieldLabel required>{text("Last name")}</FieldLabel>
          <input
            id="profile-last-name"
            name="lastName"
            required
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
          />
        </label>
      </div>
      <label>
        <FieldLabel required>{text("Phone number")}</FieldLabel>
        <PhoneInput
          className="phone-input"
          defaultCountry={defaultCountry}
          international
          id="profile-phone-number"
          name="phoneNumber"
          countryCallingCodeEditable={false}
          value={phoneNumber}
          onChange={(value) => setPhoneNumber(value ?? "")}
          required
        />
      </label>
      {requiresBusinessName && (
        <label>
          <FieldLabel required>{text("Business name")}</FieldLabel>
          <input
            name="publicBusinessName"
            autoComplete="organization"
            minLength={2}
            maxLength={160}
            value={publicBusinessName}
            onChange={(event) => setPublicBusinessName(event.target.value)}
            required
          />
          <small className="form-hint">
            {text("Couples will see this name in the marketplace.")}
          </small>
        </label>
      )}
      <p className="form-hint">
        {text("Use a WhatsApp-enabled number so other authorised users can contact you.")}
      </p>
      <Button disabled={saving} fullWidth type="submit">
        {text("Complete profile")}
      </Button>
    </form>
  );
}
