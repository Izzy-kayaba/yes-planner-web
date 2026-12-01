// Purpose: implements lib/countries.ts for the Yes Planner web application.
import { getCountries } from "libphonenumber-js";

export function countryOptions(locale: string) {
  const names = new Intl.DisplayNames([locale], { type: "region" });
  return getCountries()
    .map((code) => ({ value: code, label: names.of(code) ?? code }))
    .sort((left, right) => left.label.localeCompare(right.label, locale));
}


function countryNameKey(value: string) {
  return value.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

// Older rows may store a name in either language rather than an ISO code.
const codesByCountryName = new Map<string, string | null>();
for (const locale of ["en", "fr"]) {
  for (const { value, label } of countryOptions(locale)) {
    const key = countryNameKey(label);
    const previous = codesByCountryName.get(key);
    codesByCountryName.set(key, previous === undefined || previous === value ? value : null);
  }
}

export function countryCodeFromValue(value: string) {
  const name = value.trim();
  return /^[A-Z]{2}$/i.test(name)
    ? name.toUpperCase()
    : (codesByCountryName.get(countryNameKey(name)) ?? "");
}

const countryNames: Record<"en" | "fr", Intl.DisplayNames> = {
  en: new Intl.DisplayNames(["en"], { type: "region", fallback: "none" }),
  fr: new Intl.DisplayNames(["fr"], { type: "region", fallback: "none" }),
};

// Unrecognised text is left alone rather than attributing it to the wrong country.
export function countryDisplayName(value: string, locale: string) {
  const name = value.trim();
  const code = countryCodeFromValue(name);
  if (!code) return name;
  return countryNames[locale === "fr" ? "fr" : "en"].of(code) ?? name;
}

// A displayed country and the values sent with a business profile must agree.
export function resolveBusinessCountry(
  location: { countryCode: string; serviceArea: string },
  regionalCountry = "",
) {
  const options = new Set<string>(getCountries());
  const countryCode = [location.countryCode, location.serviceArea, regionalCountry]
    .map(countryCodeFromValue)
    .find((code) => options.has(code)) ?? "";
  const serviceArea = location.serviceArea.trim() || countryCode;
  return { countryCode, serviceArea };
}
