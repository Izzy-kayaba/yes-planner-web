import type { WorkspaceModule } from "@/lib/api/contracts";
import { parsePhoneNumberFromString } from "libphonenumber-js";

const forbiddenMoneyFields = new Set([
  "price",
  "amount",
  "budget",
  "startingPrice",
  "priceZar",
  "priceUsd",
]);

const requiredMoneyFields: Partial<Record<WorkspaceModule, string[]>> = {
  budget: ["amountMinor", "budgetMinor"],
  vendors: ["priceMinor"],
  bookings: ["amountMinor"],
  payments: ["amountMinor"],
};

export function validateWorkspaceMoney(module: WorkspaceModule, data: Record<string, unknown>) {
  // Reject ambiguous major-unit field names; the app stores monetary values as minor units.
  const invalidField = Object.keys(data).find((field) => forbiddenMoneyFields.has(field));
  if (invalidField) return `${invalidField} cannot be stored. Store minor units only.`;
  // Legacy records may lack a currency; new editors send the owner’s denomination.
  if (
    requiredMoneyFields[module] &&
    data.currency !== undefined &&
    data.currency !== "ZAR" &&
    data.currency !== "USD"
  ) {
    return "Choose a supported currency.";
  }
  // Each money-bearing module has a specific set of fields that must be safe non-negative integers.
  for (const field of requiredMoneyFields[module] ?? []) {
    const value = data[field];
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
      return `${field} must be a non-negative currency minor-unit integer.`;
    }
  }
  return null;
}

export function validateWorkspaceRecord(module: WorkspaceModule, data: Record<string, unknown>) {
  // Guest contact normalization is specific to invitations; other record types need no phone check.
  if (module !== "guests") return null;
  const phone =
    typeof data.phoneNumber === "string" ? parsePhoneNumberFromString(data.phoneNumber) : null;
  if (!phone?.isValid()) return "Enter a valid guest WhatsApp phone number with country code.";
  if (
    typeof data.email === "string" &&
    data.email.trim() &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())
  ) {
    return "Enter a valid email address or leave it blank.";
  }
  // Store normalized values so duplicate checks and later delivery use a consistent format.
  data.phoneNumber = phone.number;
  data.email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  return null;
}
