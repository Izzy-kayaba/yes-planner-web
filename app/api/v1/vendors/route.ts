import { supportedCurrency } from "@/lib/currency";
import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { visibleVendorStages } from "@/lib/vendors/marketplace-visibility";
import { ensureMongoIndexes, mongoDb } from "@/lib/mongodb";
import { paginatedResult, parsePagination } from "@/lib/api/pagination";

// Search results contain only published public profiles and use the shared page envelope.
export async function GET(request: Request) {
  const authentication = await requireApiSession(request.headers);
  if (authentication.error) return authentication.error;
  const pagination = parsePagination(new URL(request.url).searchParams);
  if (!pagination) {
    return NextResponse.json({ message: "Invalid pagination parameters." }, { status: 400 });
  }
  await ensureMongoIndexes();
  const [page] = await mongoDb
    .collection("vendorProfiles")
    .aggregate([
      ...visibleVendorStages(),
      {
        $facet: {
          count: [{ $count: "total" }],
          items: [
            { $sort: { businessName: 1, _id: 1 } },
            { $skip: pagination.skip },
            { $limit: pagination.pageSize },
            {
              $project: {
                ownerUserId: 1,
                businessName: 1,
                bio: 1,
                services: 1,
                serviceArea: 1,
                countryCode: 1,
                priceCurrency: 1,
                startingPriceMinor: 1,
                startingPriceMinMinor: 1,
                startingPriceMaxMinor: 1,
                startingPriceRangeKey: 1,
                profileImage: 1,
                portfolioImages: 1,
                claimed: 1,
                seeded: 1,
                accountGenerated: 1,
              },
            },
          ],
        },
      },
    ])
    .toArray();
  const totalItems = Number(page?.count?.[0]?.total ?? 0);
  const vendors = (page?.items ?? []) as import("mongodb").Document[];
  const items = vendors.map((vendor) => ({
    id: String(vendor._id),
    businessName: vendor.businessName,
    bio: vendor.bio,
    services: vendor.services,
    serviceArea: vendor.serviceArea,
    countryCode: vendor.countryCode ?? "",
    priceCurrency: supportedCurrency(vendor.priceCurrency) ?? null,
    startingPriceMinor: vendor.startingPriceMinor,
    startingPriceMinMinor: vendor.startingPriceMinMinor ?? vendor.startingPriceMinor,
    startingPriceMaxMinor: vendor.startingPriceMaxMinor ?? vendor.startingPriceMinor,
    startingPriceRangeKey: vendor.startingPriceRangeKey ?? "",
    profileImage: vendor.profileImage ?? "",
    portfolioImages: vendor.portfolioImages ?? [],
    claimed: Boolean(
      vendor.claimed || (vendor.ownerUserId && !vendor.seeded && !vendor.accountGenerated),
    ),
  }));
  return NextResponse.json(
    paginatedResult(items, pagination.page, pagination.pageSize, totalItems),
  );
}
