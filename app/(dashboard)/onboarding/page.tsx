// Purpose: implements app/(dashboard)/onboarding/page.tsx for the Yes Planner web application.
import { supportedCurrency } from "@/lib/currency";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  WeddingOnboardingForm,
  type WeddingOnboardingValue,
} from "@/features/onboarding/WeddingOnboardingForm";
import {
  VendorOnboardingForm,
  type VendorOnboardingValue,
} from "@/features/onboarding/VendorOnboardingForm";
import { requirePageRole } from "@/lib/auth/session";
import { mongoDb } from "@/lib/mongodb";
import { visibleVendorStages } from "@/lib/vendors/marketplace-visibility";
import { vendorPriceRanges } from "@/lib/estimate-ranges";
import { currencyForCountry, type SupportedCurrency } from "@/lib/currency";
import { detectCountry } from "@/lib/country";
import { getTextTranslator } from "@/lib/i18n-server";

export const metadata: Metadata = { title: "Wedding details" };

export default async function OnboardingPage() {
  if ((process.env.NEXT_PUBLIC_DATA_SOURCE ?? "api") === "demo") redirect("/dashboard");
  const text = await getTextTranslator();
  const session = await requirePageRole(["Couple", "Venue", "Vendor"], {
    allowUnverified: true,
    allowIncompleteProfile: true,
    allowUnpaidPlan: true,
  });
  const [user, wedding, vendor, venueVendors] = await Promise.all([
    mongoDb.collection("user").findOne({ email: session.user.email }),
    mongoDb.collection("weddingProfiles").findOne({ ownerUserId: session.user.id }),
    mongoDb.collection("vendorProfiles").findOne({ ownerUserId: session.user.id }),
    mongoDb
      .collection("vendorProfiles")
      .aggregate([
        ...visibleVendorStages({ services: "Venue" }),
        { $project: { businessName: 1 } },
        { $sort: { businessName: 1 } },
      ])
      .toArray(),
  ]);
  const requestHeaders = await headers();
  const regionalCountry =
    requestHeaders.get("x-country-code") ??
    detectCountry(new Request("http://localhost", { headers: requestHeaders }));
  const accountCurrency: SupportedCurrency =
    user?.currency === "ZAR" || user?.currency === "USD"
      ? user.currency
      : currencyForCountry(regionalCountry);
  if (session.user.role === "Vendor" || session.user.role === "Venue") {
    const initialVendor: VendorOnboardingValue = {
      firstName: String(user?.firstName ?? ""),
      lastName: String(user?.lastName ?? ""),
      phoneNumber: String(user?.phoneNumber ?? ""),
      businessName: String(vendor?.businessName ?? ""),
      contactName: String(
        vendor?.contactName ?? [user?.firstName, user?.lastName].filter(Boolean).join(" "),
      ),
      bio: String(vendor?.bio ?? ""),
      services: Array.isArray(vendor?.services) ? vendor.services.map(String) : [],
      serviceArea: String(vendor?.serviceArea ?? ""),
      countryCode: String(vendor?.countryCode ?? ""),
      startingPriceMinMinor: Number(
        vendor?.startingPriceMinMinor ??
          vendor?.startingPriceMinor ??
          vendorPriceRanges.find(
            (range) => range.id === String(vendor?.startingPriceRangeKey ?? ""),
          )?.minMinor ??
          0,
      ),
      startingPriceMaxMinor: Number(
        vendor?.startingPriceMaxMinor ??
          vendor?.startingPriceMinor ??
          vendorPriceRanges.find(
            (range) => range.id === String(vendor?.startingPriceRangeKey ?? ""),
          )?.maxMinor ??
          0,
      ),
      priceCurrency: supportedCurrency(vendor?.priceCurrency),
      startingPriceMinor: Number(vendor?.startingPriceMinor ?? 0),
      website: String(vendor?.website ?? ""),
      instagramHandle: String(vendor?.instagramHandle ?? ""),
      profileImage: String(vendor?.profileImage ?? ""),
      portfolioImages: Array.isArray(vendor?.portfolioImages)
        ? vendor.portfolioImages.map(String)
        : [],
      currency: accountCurrency,
      currencyPreferenceSet: user?.currencyPreferenceSet === true,
    };
    return (
      <div className="section-stack mx-auto w-full max-w-4xl">
        <PageHeader
          eyebrow={session.user.role === "Venue" ? "Venue organisation" : "Vendor workspace"}
          title={
            vendor && initialVendor.services.length > 0
              ? "Edit your public business profile"
              : "Complete your business profile"
          }
          description="Add the services your business offers and the details couples can view."
        />
        {session.user.emailVerified !== true ? (
          <p className="alert alert-info" role="status">
            {text("Finish your business setup first. We’ll ask you to verify your email before unlocking the rest of the platform.")}
          </p>
        ) : null}
        <VendorOnboardingForm
          accountType={session.user.role}
          initialValue={initialVendor}
          regionalCountry={regionalCountry}
        />
      </div>
    );
  }
  const initialValue: WeddingOnboardingValue = {
    firstName: String(user?.firstName ?? ""),
    lastName: String(user?.lastName ?? ""),
    phoneNumber: String(user?.phoneNumber ?? ""),
    partnerName: String(wedding?.partnerName ?? ""),
    displayName: String(wedding?.displayName ?? ""),
    weddingDate: String(wedding?.weddingDate ?? ""),
    venue: String(wedding?.venue ?? ""),
    location: String(wedding?.location ?? ""),
    budgetMinor: Number(wedding?.budgetMinor ?? 0),
    budgetEnteredMinor: Number(wedding?.budgetEnteredMinor ?? wedding?.budgetMinor ?? 0),
    budgetCurrency: wedding ? (supportedCurrency(wedding.budgetCurrency) ?? accountCurrency) : undefined,
    currency: accountCurrency,
    currencyPreferenceSet: user?.currencyPreferenceSet === true,
    estimatedGuests: Number(wedding?.estimatedGuests ?? 0),
    weddingStyle: String(wedding?.weddingStyle ?? ""),
  };

  return (
    <div className="section-stack mx-auto w-full max-w-3xl">
      <PageHeader
        eyebrow="Your wedding"
        title={wedding ? "Edit your wedding details" : "Let’s personalise your workspace"}
        description="Complete these details before opening wedding-specific planning tools. You can update them later."
      />
      <WeddingOnboardingForm
        initialValue={initialValue}
        venueOptions={venueVendors.map((venueVendor) => String(venueVendor.businessName ?? ""))}
      />
    </div>
  );
}
