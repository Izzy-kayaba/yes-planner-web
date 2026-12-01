// Purpose: implements app/api/v1/admin/vendor-claims/route.ts for the Yes Planner web application.
import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { requirePlatformApiPermission } from "@/lib/auth/platform-admin";
import { recordAdminAuditEvent } from "@/lib/auth/admin-audit";
import { ensureMongoIndexes, mongoDb } from "@/lib/mongodb";
import { weddingPlanningService } from "@/lib/vendors/services";
import { ADMIN_TABLE_PAGE_SIZE, parsePagination } from "@/lib/api/pagination";
import { listPendingVendorClaims } from "@/lib/vendors/claims";
import { claimableListingFilter } from "@/lib/vendors/claimable-listing";
import { parseAdminSearch } from "@/lib/admin/search";

// Transfer seeded public images to the verified business owner so they can later replace or remove them.
async function transferSeededMediaOwnership(
  seededListing: Record<string, unknown>,
  claimantUserId: string,
) {
  const urls = [
    seededListing.profileImage,
    ...(Array.isArray(seededListing.portfolioImages) ? seededListing.portfolioImages : []),
  ]
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.match(/^\/api\/v1\/media\/([a-f0-9]{24})$/i)?.[1])
    .filter((value): value is string => Boolean(value));
  if (!urls.length) return;
  await mongoDb.collection("vendorMedia.files").updateMany(
    {
      _id: { $in: urls.map((value) => new ObjectId(value)) },
      "metadata.visibility": "public-vendor-profile",
      "metadata.ownerUserId": null,
    },
    { $set: { "metadata.ownerUserId": claimantUserId } },
  );
}

export async function GET(request: Request) {
  const authorization = await requirePlatformApiPermission(request.headers, "verification.view");
  if (authorization.error) return authorization.error;
  const searchParams = new URL(request.url).searchParams;
  const pagination = parsePagination(searchParams, ADMIN_TABLE_PAGE_SIZE);
  if (!pagination) {
    return NextResponse.json({ message: "Invalid pagination parameters." }, { status: 400 });
  }
  const search = parseAdminSearch(searchParams);
  if (search === null) {
    return NextResponse.json(
      { message: "Search must be 100 characters or fewer." },
      { status: 400 },
    );
  }
  await ensureMongoIndexes();
  return NextResponse.json(
    await listPendingVendorClaims(pagination, search, searchParams.get("sort") ?? "oldest"),
  );
}

export async function PATCH(request: Request) {
  const authorization = await requirePlatformApiPermission(request.headers, "verification.manage");
  if (authorization.error) return authorization.error;
  const body = await request.json().catch(() => null);
  const claimId = typeof body?.claimId === "string" ? body.claimId : "";
  const status = body?.status === "Approved" || body?.status === "Declined" ? body.status : null;
  if (!ObjectId.isValid(claimId) || !status)
    return NextResponse.json(
      { message: "A claim and valid decision are required." },
      { status: 400 },
    );
  const claim = await mongoDb
    .collection("vendorClaims")
    .findOne({ _id: new ObjectId(claimId), status: "Pending" });
  if (!claim) return NextResponse.json({ message: "Pending claim not found." }, { status: 404 });
  if (status === "Approved") {
    const profileId = String(claim.profileId ?? "");
    if (!ObjectId.isValid(profileId))
      return NextResponse.json({ message: "The claimed listing is unavailable." }, { status: 409 });
    const listingFilter = claimableListingFilter(new ObjectId(profileId));
    const seededListing = await mongoDb.collection("vendorProfiles").findOne(listingFilter);
    if (!seededListing)
      return NextResponse.json(
        { message: "The listing has already been claimed." },
        { status: 409 },
      );
    const claimantUserId = String(claim.claimantUserId ?? "");
    const claimantAccount = ObjectId.isValid(claimantUserId)
      ? await mongoDb
          .collection("user")
          .findOne(
            { _id: new ObjectId(claimantUserId) },
            { projection: { accountType: 1, role: 1, emailVerified: 1 } },
          )
      : await mongoDb
          .collection("user")
          .findOne(
            { id: claimantUserId },
            { projection: { accountType: 1, role: 1, emailVerified: 1 } },
          );
    const isVenueAccount =
      claimantAccount?.accountType === "Venue" || claimantAccount?.role === "Venue";
    // Keep the seeded listing live until its new vendor owner is eligible for marketplace visibility.
    if (!isVenueAccount && claimantAccount?.emailVerified !== true) {
      return NextResponse.json(
        { message: "The vendor must verify their email before this claim can be approved." },
        { status: 409 },
      );
    }
    const seededServices = Array.isArray(seededListing.services)
      ? seededListing.services.filter(
          (service: unknown) => !isVenueAccount || service !== weddingPlanningService,
        )
      : [];
    if (isVenueAccount && !seededServices.includes("Venue")) seededServices.push("Venue");
    const existingProfile = await mongoDb
      .collection("vendorProfiles")
      .findOne({ ownerUserId: claimantUserId });
    if (existingProfile) {
      const profileFields = [
        "businessName",
        "contactName",
        "bio",
        "serviceArea",
        "website",
        "instagramHandle",
        "startingPriceMinor",
        "startingPriceMinMinor",
        "startingPriceMaxMinor",
        "startingPriceRangeKey",
        "profileImage",
        "logoSourceUrl",
      ] as const;
      const missingFields = Object.fromEntries(
        profileFields.flatMap((field) => {
          const existingValue = existingProfile[field];
          const seededValue = seededListing[field];
          return (existingValue === undefined || existingValue === null || existingValue === "") &&
            seededValue !== undefined &&
            seededValue !== null &&
            seededValue !== ""
            ? [[field, seededValue]]
            : [];
        }),
      );
      const services = [
        ...new Set([
          ...(Array.isArray(existingProfile.services) ? existingProfile.services : []),
          ...seededServices,
        ]),
      ].filter((service) => !isVenueAccount || service !== weddingPlanningService);
      const merged = await mongoDb.collection("vendorProfiles").updateOne(
        { _id: existingProfile._id, ownerUserId: claimantUserId },
        {
          $addToSet: {
            portfolioImages: {
              $each: Array.isArray(seededListing.portfolioImages)
                ? seededListing.portfolioImages
                : [],
            },
          },
          $set: {
            ...missingFields,
            services,
            claimed: true,
            published: true,
            updatedAt: new Date(),
          },
        },
      );
      if (!merged.matchedCount)
        return NextResponse.json(
          { message: "The claimant profile changed during review. Refresh and retry." },
          { status: 409 },
        );
      await transferSeededMediaOwnership(seededListing, claimantUserId);
      // Retain the source ID for claim history; never expose or re-seed it as another card.
      await mongoDb.collection("vendorProfiles").updateOne(listingFilter, {
        $set: { published: false, duplicateOf: existingProfile._id, updatedAt: new Date() },
      });
    } else {
      const attached = await mongoDb.collection("vendorProfiles").updateOne(listingFilter, {
        $set: {
          ownerUserId: claimantUserId,
          claimed: true,
          seeded: false,
          published: true,
          ...(isVenueAccount ? { services: seededServices } : {}),
          updatedAt: new Date(),
        },
      });
      if (!attached.matchedCount)
        return NextResponse.json(
          { message: "The listing has already been claimed." },
          { status: 409 },
        );
      await transferSeededMediaOwnership(seededListing, claimantUserId);
    }
  }
  await mongoDb
    .collection("vendorClaims")
    .updateOne(
      { _id: new ObjectId(claimId) },
      { $set: { status, reviewedAt: new Date(), updatedAt: new Date() } },
    );
  await recordAdminAuditEvent({
    actorUserId: authorization.session.user.id,
    permission: "verification.manage",
    action: `verification.claim_${status.toLowerCase()}`,
    resourceType: "business_claim",
    resourceId: claimId,
    outcome: "success",
  });
  return NextResponse.json({ status });
}
