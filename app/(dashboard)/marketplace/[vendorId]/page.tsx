// Purpose: implements app/(dashboard)/marketplace/[vendorId]/page.tsx for the Yes Planner web application.
import { supportedCurrency } from "@/lib/currency";
import { notFound } from "next/navigation";
import { VendorPublicProfile } from "@/features/marketplace/VendorPublicProfile";
import { requirePageRole } from "@/lib/auth/session";
import { mongoDb } from "@/lib/mongodb";
import {
  illustrativeVendorCover,
  illustrativeVendorGallery,
} from "@/lib/vendors/illustrative-covers";
import { visibleVendorStages } from "@/lib/vendors/marketplace-visibility";
import { ObjectId } from "mongodb";

export default async function VendorProfilePage({
  params,
}: {
  params: Promise<{ vendorId: string }>;
}) {
  const session = await requirePageRole(["Couple", "Vendor", "Venue"]);
  const { vendorId } = await params;
  if (!ObjectId.isValid(vendorId)) notFound();
  const [profile] = await mongoDb
    .collection("vendorProfiles")
    .aggregate(visibleVendorStages({ _id: new ObjectId(vendorId) }))
    .toArray();
  if (!profile) notFound();
  const ownerId = typeof profile.ownerUserId === "string" ? profile.ownerUserId : "";
  const vendorUser =
    ownerId && profile.accountGenerated !== true
      ? await mongoDb
          .collection("user")
          .findOne(ObjectId.isValid(ownerId) ? { _id: new ObjectId(ownerId) } : { id: ownerId }, {
            projection: { phoneNumber: 1 },
          })
      : null;
  const existingRequest =
    session.user.role === "Couple" && ownerId
      ? await mongoDb.collection("vendorRequests").findOne({
          coupleUserId: session.user.id,
          vendorUserId: ownerId,
        })
      : null;
  const existingClaim =
    ["Vendor", "Venue"].includes(session.user.role) && !ownerId
      ? await mongoDb.collection("vendorClaims").findOne({
          profileId: vendorId,
          claimantUserId: session.user.id,
        })
      : null;
  return (
    <VendorPublicProfile
      canRequest={
        session.user.role === "Couple" &&
        Boolean(ownerId) &&
        ((Array.isArray(profile.services) && profile.services.length > 0) ||
          Boolean(existingRequest))
      }
      canClaim={
        ["Vendor", "Venue"].includes(session.user.role) && !ownerId && Boolean(profile.seeded)
      }
      illustrativeCover={illustrativeVendorCover(profile)}
      illustrativeGallery={illustrativeVendorGallery(profile)}
      profileId={vendorId}
      claimed={Boolean(
        profile.claimed || (ownerId && !profile.seeded && !profile.accountGenerated),
      )}
      claimStatus={existingClaim ? String(existingClaim.status) : undefined}
      requestStatus={existingRequest ? String(existingRequest.status) : undefined}
      vendor={{
        id: ownerId,
        businessName: String(profile.businessName ?? ""),
        contactName: String(profile.contactName ?? ""),
        bio: String(profile.bio ?? ""),
        services: Array.isArray(profile.services) ? profile.services.map(String) : [],
        serviceArea: String(profile.serviceArea ?? ""),
        countryCode: String(profile.countryCode ?? ""),
        priceCurrency: supportedCurrency(profile.priceCurrency),
        startingPriceMinor: Number(profile.startingPriceMinor ?? 0),
        startingPriceMinMinor: Number(
          profile.startingPriceMinMinor ?? profile.startingPriceMinor ?? 0,
        ),
        startingPriceMaxMinor: Number(
          profile.startingPriceMaxMinor ?? profile.startingPriceMinor ?? 0,
        ),
        startingPriceRangeKey: String(profile.startingPriceRangeKey ?? ""),
        website: String(profile.website ?? ""),
        instagramHandle: String(profile.instagramHandle ?? ""),
        profileImage: String(profile.profileImage ?? "").trim(),
        portfolioImages: Array.isArray(profile.portfolioImages)
          ? profile.portfolioImages.map(String)
          : [],
        phoneNumber: String(vendorUser?.phoneNumber ?? ""),
      }}
    />
  );
}
