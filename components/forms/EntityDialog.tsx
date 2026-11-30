"use client";
// Purpose: implements components/forms/EntityDialog.tsx for the Yes Planner web application.

import { Check } from "lucide-react";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { YesSelect } from "@/components/ui/YesSelect";
import { FieldLabel } from "@/components/forms/FieldLabel";
import PhoneInput from "react-phone-number-input";
import Link from "next/link";

export type EntityFormValue = string | number | boolean;

export type EntityField = {
  name: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  min?: number;
  step?: string;
  type?:
    | "text"
    | "email"
    | "tel"
    | "number"
    | "date"
    | "time"
    | "textarea"
    | "select"
    | "color"
    | "checkbox";
  options?: Array<string | { value: string; label: string }>;
  emptyMessage?: string;
  setupHref?: string;
  setupLabel?: string;
  description?: string;
};

function TelephoneField({
  field,
  initialValue,
  placeholder,
  invalid,
  errorId,
  onChange,
}: {
  field: EntityField;
  initialValue: string;
  placeholder?: string;
  invalid?: boolean;
  errorId?: string;
  onChange?: (value: string) => void;
}) {
  const [value, setValue] = useState(initialValue);
  return (
    <PhoneInput
      className="phone-input"
      aria-label={field.label}
      countryCallingCodeEditable={false}
      defaultCountry="ZA"
      id={field.name}
      international
      name={field.name}
      aria-describedby={errorId}
      aria-invalid={invalid || undefined}
      onChange={(nextValue) => {
        const next = nextValue ?? "";
        setValue(next);
        onChange?.(next);
      }}
      placeholder={placeholder}
      value={value}
    />
  );
}

export function EntityDialog({
  open,
  title,
  description,
  fields,
  initialValues = {},
  submitLabel = "Save changes",
  onClose,
  onSave,
}: {
  open: boolean;
  title: string;
  description?: string;
  fields: EntityField[];
  initialValues?: object;
  submitLabel?: string;
  onClose: () => void;
  onSave: (values: Record<string, EntityFormValue>) => Promise<void> | void;
}) {
  const { text } = useLanguage();
  const [saving, setSaving] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const defaults = initialValues as Record<string, EntityFormValue>;

  useEffect(() => {
    if (open) {
      setFormKey((value) => value + 1);
      setErrors({});
      setFormError("");
    }
  }, [open, initialValues]);

  function clearError(fieldName: string) {
    setErrors((current) => {
      if (!current[fieldName]) return current;
      const next = { ...current };
      delete next[fieldName];
      return next;
    });
    setFormError("");
  }

  function focusField(fieldName: string) {
    const field = document.getElementById(fieldName);
    if (field instanceof HTMLElement) field.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values = Object.fromEntries(
      fields.map((field) => {
        const raw = String(data.get(field.name) ?? "");
        return [
          field.name,
          field.type === "number"
            ? raw === ""
              ? ""
              : Number(raw)
            : field.type === "checkbox"
              ? data.has(field.name)
              : raw,
        ];
      }),
    );
    const validationErrors = validateFields(fields, values);
    if (Object.keys(validationErrors).length) {
      setErrors(validationErrors);
      setFormError("");
      focusField(Object.keys(validationErrors)[0]);
      return;
    }
    setSaving(true);
    setErrors({});
    setFormError("");
    try {
      await onSave(values);
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save this guest.";
      const fieldName = fieldForServerMessage(message);
      if (fieldName) {
        setErrors({ [fieldName]: friendlyServerMessage(fieldName, message) });
        focusField(fieldName);
      } else {
        setFormError(message);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={title}
      description={description}
      onClose={onClose}
      managesBodyScroll
    >
      <form className="entity-dialog-form" key={formKey} onSubmit={submit} ref={formRef} noValidate>
        <div className="entity-dialog-body grid gap-4">
          {fields.map((field) => (
          <label className="grid gap-1.5 text-sm font-bold" key={field.name}>
            {field.type === "checkbox" ? (
              <span className="inline-flex items-center gap-2">
                <input
                  className="size-5"
                  defaultChecked={Boolean(defaults[field.name])}
                  id={field.name}
                  name={field.name}
                  type="checkbox"
                  onChange={() => clearError(field.name)}
                />
                <FieldLabel required={field.required}>{text(field.label)}</FieldLabel>
              </span>
            ) : (
              <>
                <FieldLabel required={field.required}>{text(field.label)}</FieldLabel>
                {field.type === "color" ? (
                  <ColorSwatches
                    field={field}
                    initialValue={String(defaults[field.name] ?? "")}
                    text={text}
                  />
                ) : field.type === "tel" ? (
                  <TelephoneField
                    field={field}
                    errorId={`${field.name}-error`}
                    invalid={Boolean(errors[field.name])}
                    initialValue={String(defaults[field.name] ?? "")}
                    onChange={() => clearError(field.name)}
                    placeholder={field.placeholder ? text(field.placeholder) : undefined}
                  />
                ) : field.type === "textarea" ? (
                  <textarea
                    className="min-h-28 p-3 text-sm"
                    aria-describedby={`${field.name}-error`}
                    aria-invalid={errors[field.name] ? true : undefined}
                    id={field.name}
                    name={field.name}
                    defaultValue={String(defaults[field.name] ?? "")}
                    onChange={() => clearError(field.name)}
                    placeholder={field.placeholder ? text(field.placeholder) : undefined}
                  />
                ) : field.type === "select" ? (
                  <>
                    <YesSelect
                      ariaLabel={text(field.label)}
                      defaultValue={String(defaults[field.name] ?? "")}
                      disabled={!field.options?.length}
                      id={field.name}
                      aria-describedby={`${field.name}-error`}
                      invalid={Boolean(errors[field.name])}
                      name={field.name}
                      onChange={() => clearError(field.name)}
                      placeholder={text("Select an option")}
                      options={(field.options ?? []).map((option) =>
                        typeof option === "string"
                          ? { value: option, label: text(option) }
                          : { value: option.value, label: text(option.label) },
                      )}
                    />
                    {!field.options?.length && field.setupHref && (
                      <label className="select-setup-hint">
                        <span>{text(field.emptyMessage ?? "This list is empty.")}</span>{" "}
                        <Link href={field.setupHref}>
                          {text(field.setupLabel ?? "Set it up first")}
                        </Link>
                      </label>
                    )}
                  </>
                ) : (
                  <input
                    className="h-11 px-3 text-sm"
                    id={field.name}
                    name={field.name}
                    type={field.type ?? "text"}
                    min={field.min}
                    step={field.step}
                    aria-describedby={`${field.name}-error`}
                    aria-invalid={errors[field.name] ? true : undefined}
                    defaultValue={String(defaults[field.name] ?? "")}
                    onChange={() => clearError(field.name)}
                    placeholder={field.placeholder ? text(field.placeholder) : undefined}
                  />
                )}
                {field.description && (
                  <span className="text-xs font-normal text-yes-muted">{text(field.description)}</span>
                )}
                {errors[field.name] && (
                  <span className="field-error" id={`${field.name}-error`} role="alert">
                    {text(errors[field.name])}
                  </span>
                )}
              </>
            )}
          </label>
          ))}
          {formError && (
            <p className="form-error" role="alert">
              {text(formError)}
            </p>
          )}
        </div>
        <div className="entity-dialog-footer mt-2 flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            {text("Cancel")}
          </Button>
          <Button type="submit" disabled={saving}>
            {text(saving ? "Saving…" : submitLabel)}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function validateFields(fields: EntityField[], values: Record<string, EntityFormValue>) {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const value = String(values[field.name] ?? "").trim();
    if (field.required && !value) {
      errors[field.name] =
        field.name === "group"
          ? "Choose a valid guest group."
          : `Enter a ${field.label.toLowerCase().replace(/\s*\*$/, "")}.`;
      continue;
    }
    if (field.type === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      errors[field.name] = "Enter a valid email address or leave it blank.";
    }
    if (field.type === "number") {
      const numericValue = Number(value);
      if (!Number.isFinite(numericValue)) {
        errors[field.name] = `Enter a valid ${field.label.toLowerCase()}.`;
      } else if (field.min !== undefined && numericValue < field.min) {
        errors[field.name] = "Amount cannot be negative.";
      } else if (field.step === "0.01" && !/^\d+(?:\.\d{1,2})?$/.test(value)) {
        errors[field.name] = "Enter an amount with no more than two decimal places.";
      }
    }
    if (field.type === "tel" && value) {
      const phone = parsePhoneNumberFromString(value);
      if (!phone?.isValid()) {
        errors[field.name] = "Enter a valid guest WhatsApp phone number with country code.";
      }
    }
  }
  return errors;
}

function fieldForServerMessage(message: string) {
  if (/amountMinor|budgetMinor/i.test(message)) return "amount";
  if (/guest group/i.test(message)) return "group";
  if (/guest WhatsApp phone/i.test(message)) return "phoneNumber";
  if (/valid email/i.test(message)) return "email";
  return null;
}

function friendlyServerMessage(fieldName: string, message: string) {
  if (fieldName === "amount" && /amountMinor|budgetMinor/i.test(message)) {
    return "Amount must be zero or greater.";
  }
  return message;
}

function ColorSwatches({
  field,
  initialValue,
  text,
}: {
  field: EntityField;
  initialValue: string;
  text: (value: string) => string;
}) {
  const options = (field.options ?? []).map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  );
  const [selected, setSelected] = useState(initialValue || options[0]?.value || "");

  return (
    <div className="color-swatch-grid" role="radiogroup" aria-label={text(field.label)}>
      <input name={field.name} type="hidden" value={selected} />
      {options.map((option) => (
        <button
          aria-label={text(option.label)}
          aria-checked={selected === option.value}
          className={`color-swatch${selected === option.value ? " selected" : ""}`}
          key={option.value}
          onClick={() => setSelected(option.value)}
          role="radio"
          style={{ backgroundColor: option.value }}
          type="button"
        >
          {selected === option.value && <Check aria-hidden="true" size={15} />}
        </button>
      ))}
    </div>
  );
}
