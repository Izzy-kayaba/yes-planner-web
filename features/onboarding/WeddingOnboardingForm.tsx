"use client";
// Purpose: implements features/onboarding/WeddingOnboardingForm.tsx for the Yes Planner web application.

import { useCurrency } from "@/components/providers/CurrencyProvider";
import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { apiRequest } from "@/lib/api/client";
import moment from "moment";
import { YesSelect } from "@/components/ui/YesSelect";
import { FieldLabel } from "@/components/forms/FieldLabel";
import type { SupportedCurrency } from "@/lib/currency";
import { countryOptions } from "@/lib/countries";
import { budgetRanges, guestRanges, inferGuestRange, inferMoneyRange } from "@/lib/estimate-ranges";

export type WeddingOnboardingValue = {
  firstName: string;
  lastName: string;
  partnerName: string;
  displayName: string;
  weddingDate: string;
  venue: string;
  location: string;
  budgetMinor: number;
  budgetEnteredMinor?: number;
  budgetCurrency?: "USD" | "ZAR";
  currency?: SupportedCurrency;
  currencyPreferenceSet?: boolean;
  budgetRangeKey?: string;
  estimatedGuests: number;
  guestRangeKey?: string;
  weddingStyle: string;
  phoneNumber?: string;
};

const emptyValue: WeddingOnboardingValue = {
  firstName: "",
  lastName: "",
  partnerName: "",
  displayName: "",
  weddingDate: "",
  venue: "",
  location: "",
  budgetMinor: 0,
  estimatedGuests: 0,
  weddingStyle: "",
  currency: "USD",
};

export function WeddingOnboardingForm({
  initialValue,
  venueOptions = [],
}: {
  initialValue?: WeddingOnboardingValue;
  venueOptions?: string[];
}) {
  const router = useRouter();
  const { language, text } = useLanguage();
  const [value, setValue] = useState(initialValue ?? emptyValue);
  const { currency: regionalCurrency } = useCurrency();
  const currency = value.budgetCurrency ?? value.currency ?? regionalCurrency;
  const accountCurrency = value.currencyPreferenceSet ? (value.currency ?? currency) : currency;
  const [budgetInput, setBudgetInput] = useState(
    (initialValue?.budgetEnteredMinor ?? initialValue?.budgetMinor)
      ? String((initialValue.budgetEnteredMinor ?? initialValue.budgetMinor) / 100)
      : "",
  );
  const [saving, setSaving] = useState(false);
  const [displayNameEdited, setDisplayNameEdited] = useState(Boolean(initialValue?.displayName));

  useEffect(() => {
    const displayName = [value.firstName.trim(), value.partnerName.trim()]
      .filter(Boolean)
      .join(" & ")
      .slice(0, 100);
    if (!displayNameEdited && value.displayName !== displayName) {
      setValue((current) => ({ ...current, displayName }));
    }
  }, [displayNameEdited, value.displayName, value.firstName, value.partnerName]);

  function update<K extends keyof WeddingOnboardingValue>(
    field: K,
    nextValue: WeddingOnboardingValue[K],
  ) {
    setValue((current) => ({ ...current, [field]: nextValue }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const budgetMinor = Math.round(Number(budgetInput) * 100);
    const budgetRangeKey =
      value.budgetRangeKey || inferMoneyRange(budgetRanges, budgetMinor) || budgetRanges[0].id;
    const guestRangeKey =
      value.guestRangeKey || inferGuestRange(value.estimatedGuests) || guestRanges[0].id;
    setSaving(true);
    try {
      await apiRequest("/api/v1/wedding-profile", {
        method: "PUT",
        body: JSON.stringify({
          ...value,
          budgetMinor,
          budgetEnteredMinor: budgetMinor,
          budgetCurrency: currency,
          currency: accountCurrency,
          budgetRangeKey,
          estimatedGuests: value.estimatedGuests,
          guestRangeKey,
        }),
      });
      toast.success(text("Wedding details saved."));
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      toast.error(
        text(error instanceof Error ? error.message : "Wedding details could not be saved."),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="panel onboarding-form grid gap-6" onSubmit={save}>
      <div className="onboarding-section-heading">
        <span>1</span>
        <div>
          <h2>{text("About you")}</h2>
          <p>{text("Tell us who is planning this celebration.")}</p>
        </div>
      </div>
      <div className="form-row">
        <label>
          <FieldLabel required>{text("Your first name")}</FieldLabel>
          <input
            id="wedding-first-name"
            name="firstName"
            autoComplete="given-name"
            onChange={(event) => update("firstName", event.target.value)}
            required
            value={value.firstName}
          />
        </label>
        <label>
          <FieldLabel required>{text("Your last name")}</FieldLabel>
          <input
            id="wedding-last-name"
            name="lastName"
            autoComplete="family-name"
            onChange={(event) => update("lastName", event.target.value)}
            required
            value={value.lastName}
          />
        </label>
      </div>
      <div className="onboarding-section-heading">
        <span>2</span>
        <div>
          <h2>{text("Celebration details")}</h2>
          <p>{text("These details personalise dates, budgets and recommendations.")}</p>
        </div>
      </div>
      <div className="form-row">
        <label>
          <FieldLabel required>{text("Partner's name")}</FieldLabel>
          <input
            id="wedding-partner-name"
            name="partnerName"
            onChange={(event) => update("partnerName", event.target.value)}
            required
            value={value.partnerName}
          />
        </label>
        <label>
          <FieldLabel required>{text("Couple display name")}</FieldLabel>
          <input
            id="wedding-display-name"
            maxLength={100}
            name="displayName"
            onChange={(event) => {
              setDisplayNameEdited(true);
              update("displayName", event.target.value);
            }}
            required
            value={value.displayName}
          />
        </label>
      </div>
      <div className="form-row">
        <div className="budget-currency-field">
          <label htmlFor="wedding-budget">
            <FieldLabel required>{text("Estimated wedding budget")}</FieldLabel>
          </label>
          <div className="budget-currency-control">
            <input
              aria-label={text("Estimated wedding budget amount")}
              id="wedding-budget"
              inputMode="decimal"
              min="0.01"
              name="budgetAmount"
              onChange={(event) => setBudgetInput(event.target.value)}
              required
              step="0.01"
              type="number"
              value={budgetInput}
            />
            <div className="budget-currency-picker">
              <select
                aria-label={text("Budget currency")}
                disabled={value.currencyPreferenceSet === true}
                id="wedding-budget-currency"
                name="budgetCurrency"
                value={currency}
                onChange={(event) => update("budgetCurrency", event.target.value as "USD" | "ZAR")}
              >
                <option value="USD">USD</option>
                <option value="ZAR">ZAR</option>
              </select>
              <ChevronDown aria-hidden="true" className="budget-currency-chevron" size={16} />
            </div>
          </div>
        </div>
        <label>
          <FieldLabel required>{text("Estimated guests")}</FieldLabel>
          <input
            aria-label={text("Estimated guests")}
            id="wedding-guests"
            min="1"
            name="estimatedGuests"
            onChange={(event) => update("estimatedGuests", Number(event.target.value))}
            required
            type="number"
            value={value.estimatedGuests || ""}
          />
        </label>
      </div>
      <div className="form-row">
        <label>
          {text("Wedding style")}
          <YesSelect
            ariaLabel={text("Wedding style")}
            id="wedding-style"
            name="weddingStyle"
            onChange={(nextValue) => update("weddingStyle", nextValue)}
            options={[
              "Classic",
              "Modern",
              "Romantic",
              "Minimal",
              "Traditional",
              "Destination",
              "Other",
            ].map((item) => ({ value: item, label: text(item) }))}
            placeholder={text("Select a style")}
            value={value.weddingStyle}
          />
        </label>
        <label>
          <FieldLabel required>{text("Wedding date")}</FieldLabel>
          <input
            id="wedding-date"
            min={moment().format("YYYY-MM-DD")}
            name="weddingDate"
            onChange={(event) => update("weddingDate", event.target.value)}
            required
            type="date"
            value={value.weddingDate}
          />
        </label>
      </div>

      <div className="form-row">
        <label>
          <FieldLabel required>{text("Wedding venue")}</FieldLabel>
          <input
            id="wedding-venue"
            list="wedding-venue-options"
            name="venue"
            onChange={(event) => update("venue", event.target.value)}
            placeholder={text("Choose a venue or type another name")}
            required
            value={value.venue}
          />
          <datalist id="wedding-venue-options">
            {venueOptions.map((venue) => (
              <option key={venue} value={venue} />
            ))}
          </datalist>
        </label>
        <label>
          <FieldLabel required>{text("Wedding location")}</FieldLabel>
          <YesSelect
            ariaLabel={text("Wedding location")}
            id="wedding-location"
            name="location"
            onChange={(country) => update("location", country)}
            options={countryOptions(language)}
            placeholder={text("Select a country")}
            required
            value={value.location}
          />
        </label>
      </div>
      <div className="settings-actions">
        <Button disabled={saving} type="submit">
          {saving ? text("Saving…") : text("Save and continue")}
        </Button>
      </div>
    </form>
  );
}
