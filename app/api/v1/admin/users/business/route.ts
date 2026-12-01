import { nonReservedAdminAccountFilter } from "@/lib/admin/reserved-accounts";
import { MongoServerError, ObjectId, type ClientSession } from "mongodb";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupportedCountry } from "libphonenumber-js";
import { recordAdminAuditEvent } from "@/lib/auth/admin-audit";
import { requirePlatformApiPermission } from "@/lib/auth/platform-admin";
import { escapedAdminSearch, parseAdminSearch } from "@/lib/admin/search";
import { loadUserBusinesses } from "@/lib/admin/user-businesses";
import { ensureMongoIndexes, mongoClient, mongoDb } from "@/lib/mongodb";
import { isVendorService } from "@/lib/vendors/services";

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);
const schema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("existing"), userId: objectId, businessId: objectId }),
  z.object({
    mode: z.literal("new"),
    userId: objectId,
    businessName: z.string().trim().min(2).max(160),
    services: z.array(z.string().refine(isVendorService)).min(1).max(10),
    serviceArea: z.string().trim().min(2).max(180),
    countryCode: z.string().trim().refine(isSupportedCountry),
    published: z.boolean(),
  }),
]);
const unowned = {
  claimed: { $ne: true },
  duplicateOf: { $exists: false },
  $or: [{ ownerUserId: null }, { ownerUserId: "" }],
};

class SetupConflict extends Error {}

async function authorized(headers: Headers) {
  const result = await requirePlatformApiPermission(headers, "users.manage");
  if (result.error) return result;
  if (!result.access.permissions.includes("businesses.manage")) {
    return {
      error: NextResponse.json({ message: "Platform permission required." }, { status: 403 }),
    };
  }
  return result;
}

export async function GET(request: Request) {
  const auth = await authorized(request.headers);
  if (auth.error) return auth.error;
  const search = parseAdminSearch(new URL(request.url).searchParams);
  if (!search || search.length < 2) return NextResponse.json({ items: [] });
  const rows = await mongoDb
    .collection("vendorProfiles")
    .find(
      { ...unowned, businessName: { $regex: escapedAdminSearch(search), $options: "i" } },
      { projection: { businessName: 1, serviceArea: 1, countryCode: 1, published: 1 } },
    )
    .sort({ businessName: 1, _id: 1 })
    .limit(21)
    .toArray();
  const pending = new Set(
    await mongoDb.collection("vendorClaims").distinct("profileId", {
      status: "Pending",
      profileId: { $in: rows.map((row) => String(row._id)) },
    }),
  );
  return NextResponse.json({
    truncated: rows.length > 20,
    items: rows.slice(0, 20).map((row) => ({
      id: String(row._id),
      name: row.businessName,
      area: row.serviceArea,
      country: row.countryCode,
      published: row.published === true,
      pending: pending.has(String(row._id)),
    })),
  });
}

export async function POST(request: Request) {
  const auth = await authorized(request.headers);
  if (auth.error) return auth.error;
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return NextResponse.json({ message: "Check the required business details." }, { status: 400 });
  const data = input.data;
  await ensureMongoIndexes();
  const profiles = mongoDb.collection("vendorProfiles");
  const claims = mongoDb.collection("vendorClaims");
  const execute = async (session?: ClientSession) => {
    const user = await mongoDb
      .collection("user")
      .findOne({ _id: new ObjectId(data.userId), ...nonReservedAdminAccountFilter }, { session });
    const type = user?.accountType ?? user?.role;
    if (
      !user ||
      user.banned === true ||
      user.emailVerified !== true ||
      !["Vendor", "Planner", "Venue"].includes(String(type))
    ) {
      throw new SetupConflict("Choose an active, email-verified vendor or venue account.");
    }
    const ownerUserId = String(user._id);
    const userIds = [...new Set([ownerUserId, String(user.id ?? "")].filter(Boolean))];
    if ((await loadUserBusinesses([user], session)).get(ownerUserId)?.length) {
      throw new SetupConflict("This account already has a business linked.");
    }
    if (
      await claims.findOne(
        {
          status: "Pending",
          $or: [
            { claimantUserId: { $in: userIds } },
            ...(data.mode === "existing" ? [{ profileId: data.businessId }] : []),
          ],
        },
        { session },
      )
    ) {
      throw new SetupConflict("A business claim is pending. Resolve it in verification first.");
    }
    const now = new Date();
    const at = { session };
    let businessId: string;
    if (data.mode === "existing") {
      const id = new ObjectId(data.businessId);
      const filter = { _id: id, ...unowned };
      const candidate = await profiles.findOne(filter, at);
      if (!candidate) throw new SetupConflict("This listing is no longer available to link.");
      if (type === "Venue" && !candidate.services?.includes("Venue")) {
        throw new SetupConflict("A venue account must be linked to a venue.");
      }
      const imgs = [
        candidate.profileImage,
        ...(Array.isArray(candidate.portfolioImages) ? candidate.portfolioImages : []),
      ].flatMap((url) =>
        typeof url === "string"
          ? (url.match(/^\/api\/v1\/media\/([a-f0-9]{24})$/i)?.[1] ?? [])
          : [],
      );
      if (!session && imgs.length)
        throw new SetupConflict(
          "Linking a listing with stored images requires a transactional database.",
        );
      const result = await profiles.updateOne(
        filter,
        { $set: { ownerUserId, claimed: true, updatedAt: now } },
        at,
      );
      if (!result.modifiedCount)
        throw new SetupConflict("This listing is no longer available to link.");
      if (imgs.length)
        await mongoDb.collection("vendorMedia.files").updateMany(
          {
            _id: { $in: imgs.map((id) => new ObjectId(id)) },
            "metadata.visibility": "public-vendor-profile",
            "metadata.ownerUserId": null,
          },
          { $set: { "metadata.ownerUserId": ownerUserId } },
          at,
        );
      businessId = String(id);
    } else {
      if (type === "Venue" && !data.services.includes("Venue")) {
        throw new SetupConflict("Select Venue as a service for a venue account.");
      }
      // Check the whole directory, including drafts or claimed profiles, before adding a second card.
      const name = escapedAdminSearch(data.businessName).replace(/\s+/g, "\\s+");
      if (
        await profiles.findOne(
          {
            duplicateOf: { $exists: false },
            businessName: { $regex: `^\\s*${name}\\s*$`, $options: "i" },
            countryCode: { $in: [data.countryCode, null, ""] },
          },
          at,
        )
      ) {
        throw new SetupConflict(
          "A listing with this business name already exists. Review it before creating another.",
        );
      }
      const setupKey = `${data.countryCode}:${data.businessName.toLowerCase().replace(/\s+/g, " ")}`;
      const result = await profiles.insertOne(
        {
          ownerUserId,
          businessName: data.businessName,
          services: [...new Set(data.services)],
          serviceArea: data.serviceArea,
          countryCode: data.countryCode,
          published: data.published,
          adminSetupKey: setupKey,
          claimed: true,
          seeded: false,
          createdAt: now,
          updatedAt: now,
        },
        at,
      );
      businessId = String(result.insertedId);
    }
    await recordAdminAuditEvent(
      {
        actorUserId: auth.session.user.id,
        permission: "businesses.manage",
        action: data.mode === "existing" ? "business.admin_linked" : "business.admin_created",
        resourceType: "business",
        resourceId: businessId,
        outcome: "success",
        changes: {
          ownerUserId: { before: null, after: ownerUserId },
          ...(data.mode === "new" ? { published: { before: null, after: data.published } } : {}),
        },
      },
      session,
    );
    return businessId;
  };
  try {
    const businessId =
      process.env.NODE_ENV === "production"
        ? await mongoClient.withSession((session) =>
            session.withTransaction(() => execute(session)),
          )
        : await execute();
    return NextResponse.json({ businessId }, { status: data.mode === "new" ? 201 : 200 });
  } catch (error) {
    if (
      error instanceof SetupConflict ||
      (error instanceof MongoServerError && error.code === 11000)
    ) {
      return NextResponse.json(
        {
          message:
            error instanceof SetupConflict
              ? error.message
              : "This account or business has already been linked. Refresh and check the business list.",
        },
        { status: 409 },
      );
    }
    throw error;
  }
}
