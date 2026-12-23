import { countryCodeFromValue } from "@/lib/countries";

export function MarketplaceCountryFlag({
  countryCode,
  locale,
  inline = false,
}: {
  countryCode: string;
  locale: string;
  inline?: boolean;
}) {
  const code = countryCodeFromValue(countryCode);
  if (!/^[A-Z]{2}$/.test(code)) return null;

  const countryName = new Intl.DisplayNames([locale], {
    type: "region",
    fallback: "none",
  }).of(code);
  if (!countryName || countryName === code) return null;

  return (
    <span
      aria-label={countryName}
      className={`marketplace-country-flag${inline ? " marketplace-country-flag-inline" : ""}`}
      role="img"
      style={{ backgroundImage: `url("/country-flags/${code}.svg")` }}
      title={countryName}
    />
  );
}
