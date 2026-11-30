"use client";

import { Coins } from "lucide-react";
import { FieldLabel } from "@/components/forms/FieldLabel";
import { YesSelect } from "@/components/ui/YesSelect";
import { currencyLabel, type SupportedCurrency } from "@/lib/currency";

export function CurrencyChoice({
  value,
  onChange,
  text,
  field = "account",
}: {
  value: SupportedCurrency;
  onChange: (value: SupportedCurrency) => void;
  text: (value: string) => string;
  field?: "account" | "price" | "budget";
}) {
  const label =
    field === "price"
      ? "Price currency"
      : field === "budget"
        ? "Budget currency"
        : "Currency for this account";
  return (
    <label>
      <FieldLabel required>{text(label)}</FieldLabel>
      <YesSelect
        ariaLabel={text(label)}
        id={`onboarding-${field}-currency`}
        leadingIcon={<Coins size={15} aria-hidden="true" />}
        name={`${field}Currency`}
        onChange={(next) => onChange(next as SupportedCurrency)}
        options={[
          { value: "ZAR", label: text(currencyLabel("ZAR")) },
          { value: "USD", label: text(currencyLabel("USD")) },
        ]}
        value={value}
      />
      <small className="form-hint">
        {text(
          field === "account"
            ? "Choose your currency once. It cannot be changed later from the app."
            : "Changing the currency does not convert the amount.",
        )}
      </small>
    </label>
  );
}
