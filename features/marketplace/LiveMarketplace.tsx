"use client";
// Purpose: implements features/marketplace/LiveMarketplace.tsx for the Yes Planner web application.

import { formatMoneyNumber, type SupportedCurrency } from "@/lib/currency";
import { BadgeCheck, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { PageHeader } from "@/components/ui/PageHeader";
import { getInitials } from "@/lib/initials";
import { YesSelect } from "@/components/ui/YesSelect";
import { inferMoneyRange, moneyRangeLabel, vendorPriceRanges } from "@/lib/estimate-ranges";
import { LIST_PAGE_SIZE, Pagination } from "@/components/ui/Pagination";
import { countryOptions } from "@/lib/countries";
import { formatVendorPriceRange } from "@/lib/vendors/pricing";
import { MarketplaceCountryFlag } from "@/features/marketplace/MarketplaceCountryFlag";

export type MarketplaceVendor = {
  id: string;
  businessName: string;
  services: string[];
  serviceArea: string;
  countryCode: string;
  priceCurrency?: SupportedCurrency;
  startingPriceMinor: number;
  startingPriceMinMinor: number;
  startingPriceMaxMinor: number;
  startingPriceRangeKey?: string;
  profileImage: string;
  illustrativeCover?: string;
  claimed: boolean;
};

export function LiveMarketplace({ vendors }: { vendors: MarketplaceVendor[] }) {
  const { language, text, t } = useLanguage();
  const { currency, displayStoredMoney } = useCurrency();
  const [query, setQuery] = useState("");
  const [service, setService] = useState("All");
  const [priceRange, setPriceRange] = useState("All");
  const [country, setCountry] = useState("All");
  const [page, setPage] = useState(1);
  const services = useMemo(
    () => ["All", ...Array.from(new Set(vendors.flatMap((vendor) => vendor.services))).sort()],
    [vendors],
  );
  const results = vendors.filter(
    (vendor) =>
      (service === "All" || vendor.services.includes(service)) &&
      (country === "All" || vendor.countryCode === country) &&
      (priceRange === "All" ||
        (vendor.priceCurrency === currency &&
          (vendor.startingPriceRangeKey ||
            inferMoneyRange(vendorPriceRanges, vendor.startingPriceMinor)) === priceRange)) &&
      `${vendor.businessName} ${vendor.serviceArea} ${vendor.services.join(" ")}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(results.length / LIST_PAGE_SIZE)));
  const visibleResults = results.slice(
    (currentPage - 1) * LIST_PAGE_SIZE,
    currentPage * LIST_PAGE_SIZE,
  );

  function priceLabel(vendor: MarketplaceVendor) {
    if (vendor.startingPriceMaxMinor <= 0) return text("Quote required");
    return formatVendorPriceRange(
      vendor.startingPriceMinMinor,
      vendor.startingPriceMaxMinor,
      (amount) => displayStoredMoney(amount, vendor.priceCurrency),
    );
  }

  return (
    <div className="section-stack marketplace-page">
      <PageHeader
        eyebrow={text("Vendor marketplace")}
        title={text("Find your creative team")}
        description={text(
          "Browse real vendor profiles, portfolios and services, then send a work request.",
        )}
      />
      <section className="marketplace-search">
        <label>
          <Search size={16} />
          <input
            id="marketplace-search"
            name="marketplaceSearch"
            onChange={(event) => setQuery(event.target.value)}
            placeholder={text("Search vendors")}
            value={query}
          />
        </label>
        <YesSelect
          ariaLabel={text("Price range")}
          id="marketplace-price-range"
          name="priceRange"
          onChange={setPriceRange}
          options={[
            { value: "All", label: text("All prices") },
            ...vendorPriceRanges.map((range) => ({
              value: range.id,
              label: moneyRangeLabel(range, formatMoneyNumber, t),
            })),
          ]}
          value={priceRange}
        />
        <YesSelect
          ariaLabel={text("Country")}
          id="marketplace-country"
          name="country"
          onChange={setCountry}
          options={[
            { value: "All", label: text("All countries") },
            ...countryOptions(language).filter((option) =>
              vendors.some((vendor) => vendor.countryCode === option.value),
            ),
          ]}
          value={country}
        />
      </section>
      <div className="category-scroll">
        {services.map((item) => (
          <button
            className={service === item ? "active" : ""}
            key={item}
            onClick={() => setService(item)}
          >
            {text(item)}
          </button>
        ))}
      </div>
      {results.length ? (
        <section className="vendor-grid marketplace-grid">
          {visibleResults.map((vendor) => (
            <article className="vendor-card marketplace-country-card" key={vendor.id}>
              <Link
                aria-label={`${text("View profile")}: ${vendor.businessName}`}
                className="marketplace-vendor-card-link"
                href={`/marketplace/${encodeURIComponent(vendor.id)}`}
              >
                <div
                  className={`vendor-cover tall tone-rose${vendor.profileImage || vendor.illustrativeCover ? " has-image" : ""}`}
                >
                  {vendor.profileImage || vendor.illustrativeCover ? (
                    <Image
                      alt=""
                      className={vendor.profileImage ? "vendor-card-profile-image" : undefined}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      src={vendor.profileImage || vendor.illustrativeCover!}
                      unoptimized={Boolean(vendor.profileImage)}
                    />
                  ) : (
                    <span>{getInitials(vendor.businessName)}</span>
                  )}
                </div>
                <div className="vendor-card-copy">
                  <p>{vendor.services.map(text).join(" · ")}</p>
                  <div className="vendor-name-line">
                    <h3>{vendor.businessName}</h3>
                    {vendor.claimed && (
                      <BadgeCheck
                        aria-label={text("Verified business")}
                        className="vendor-verified-icon"
                        size={17}
                      />
                    )}
                  </div>
                  <p>{vendor.serviceArea}</p>
                  <strong>{priceLabel(vendor)}</strong>
                </div>
              </Link>
              <MarketplaceCountryFlag countryCode={vendor.countryCode} locale={language} />
            </article>
          ))}
        </section>
      ) : (
        <section className="panel text-center text-yes-muted">
          {text("No vendor profiles match this search yet.")}
        </section>
      )}
      <Pagination page={currentPage} total={results.length} onChange={setPage} />
    </div>
  );
}
