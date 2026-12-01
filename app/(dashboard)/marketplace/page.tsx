// Purpose: implements app/(dashboard)/marketplace/page.tsx for the Yes Planner web application.
import { supportedCurrency } from "@/lib/currency";
import type { Metadata } from "next";
import { Marketplace } from "@/features/marketplace/Marketplace";
import { LiveMarketplace, type MarketplaceVendor } from "@/features/marketplace/LiveMarketplace";
import { getTextTranslator } from "@/lib/i18n-server";
import { requirePageRole } from "@/lib/auth/session";
import { mongoDb } from "@/lib/mongodb";
import { illustrativeVendorCover } from "@/lib/vendors/illustrative-covers";
import { visibleVendorStages } from "@/lib/vendors/marketplace-visibility";

export async function generateMetadata(): Promise<Metadata> {
  const text = await getTextTranslator();
  return { title: text("Vendor marketplace") };
}
export default async function MarketplacePage() {
  if ((process.env.NEXT_PUBLIC_DATA_SOURCE ?? "api") === "demo") return <Marketplace />;
  await requirePageRole(["Couple", "Vendor", "Venue"]);
  const profiles = await mongoDb
    .collection("vendorProfiles")
    .aggregate(visibleVendorStages())
    .toArray();
  const vendors: MarketplaceVendor[] = profiles.map((profile) => ({
    id: String(profile._id),
    businessName: String(profile.businessName ?? ""),
    services: Array.isArray(profile.services) ? profile.services.map(String) : [],
    serviceArea: String(profile.serviceArea ?? ""),
    countryCode: String(profile.countryCode ?? ""),
    priceCurrency: supportedCurrency(profile.priceCurrency),
    startingPriceMinor: Number(profile.startingPriceMinor ?? 0),
    startingPriceMinMinor: Number(profile.startingPriceMinMinor ?? profile.startingPriceMinor ?? 0),
    startingPriceMaxMinor: Number(profile.startingPriceMaxMinor ?? profile.startingPriceMinor ?? 0),
    startingPriceRangeKey: String(profile.startingPriceRangeKey ?? ""),
    profileImage: String(profile.profileImage ?? "").trim(),
    illustrativeCover: illustrativeVendorCover(profile),
    claimed: Boolean(
      profile.claimed || (profile.ownerUserId && !profile.seeded && !profile.accountGenerated),
    ),
  }));
  return <LiveMarketplace vendors={vendors} />;
}
