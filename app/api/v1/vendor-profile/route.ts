import { ObjectId } from "mongodb";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSession } from "@/lib/auth/session";
import { ensureMongoIndexes, mongoDb } from "@/lib/mongodb";
import { isVendorService, weddingPlanningService } from "@/lib/vendors/services";
import { vendorPriceRanges } from "@/lib/estimate-ranges";
import { validateVendorPriceRange } from "@/lib/vendors/pricing";
import { lockCurrencyPreference } from "@/lib/currency-preference";

const imageSchema = z
  .string()
  .max(120)
  .regex(/^\/api\/v1\/media\/[a-f0-9]{24}$/, "Invalid image reference.");

const profileSchema = z
  .object({
    firstName: z.string().trim().min(2).max(80),
    lastName: z.string().trim().min(2).max(80),
    phoneNumber: z.string().trim().min(1).max(40),
    businessName: z.string().trim().min(2).max(160),
    contactName: z.string().trim().min(2).max(120),
    bio: z.string().trim().min(30).max(2_000),
    services: z.array(z.string()).min(1).max(10),
    serviceArea: z.string().trim().min(2).max(180),
    countryCode: z
      .string()
      .trim()
      .length(2)
      .regex(/^[A-Z]{2}$/),
    priceCurrency: z.enum(["USD", "ZAR"]).default("USD"),
    currency: z.enum(["USD", "ZAR"]).optional(),
    startingPriceMinMinor: z.coerce.number().int().nonnegative().max(100_000_000_000),
    startingPriceMaxMinor: z.coerce.number().int().nonnegative().max(100_000_000_000),
    startingPriceMinor: z.coerce.number().int().nonnegative().max(100_000_000_000),
    startingPriceRangeKey: z
      .string()
      .refine((value) => vendorPriceRanges.some((range) => range.id === value)),
    website: z.union([z.url(), z.literal("")]),
    instagramHandle: z.string().trim().max(80),
    profileImage: z.union([imageSchema, z.literal("")]),
    portfolioImages: z.array(imageSchema).max(6),
  })
  .refine(
    (value) =>
      validateVendorPriceRange(value.startingPriceMinMinor, value.startingPriceMaxMinor).valid,
    {
      message: "Minimum price cannot be greater than maximum price.",
      path: ["startingPriceMaxMinor"],
    },
  );

// Return only fields that are safe for marketplace and public-profile consumers.
function publicProfile(document: Record<string, unknown>) {
  return {
    id: String(document.ownerUserId),
    businessName: document.businessName,
    contactName: document.contactName,
    bio: document.bio,
    services: document.services,
    serviceArea: document.serviceArea,
    countryCode: document.countryCode,
    priceCurrency: document.priceCurrency === "ZAR" ? "ZAR" : "USD",
    startingPriceMinMinor: document.startingPriceMinMinor ?? document.startingPriceMinor,
    startingPriceMaxMinor: document.startingPriceMaxMinor ?? document.startingPriceMinor,
    startingPriceMinor: document.startingPriceMinor,
    startingPriceRangeKey: document.startingPriceRangeKey ?? "",
    website: document.website ?? "",
    instagramHandle: document.instagramHandle ?? "",
    profileImage: document.profileImage ?? "",
    portfolioImages: document.portfolioImages ?? [],
  };
}

// Return only the signed-in business owner's profile, never another account's draft.
export async function GET(request: Request) {
  const authentication = await requireApiSession(request.headers, {
    allowIncompleteProfile: true,
    allowUnverified: true,
    allowUnpaidPlan: true,
  });
  if (authentication.error) return authentication.error;
  const profile = await mongoDb
    .collection("vendorProfiles")
    .findOne({ ownerUserId: authentication.session.user.id });
  return NextResponse.json(profile ? publicProfile(profile) : null);
}

export async function PUT(request: Request) {
  // Keep server-side validation authoritative because browser validation can be bypassed.
  const authentication = await requireApiSession(request.headers, {
    allowIncompleteProfile: true,
    allowUnverified: true,
    allowUnpaidPlan: true,
  });
  if (authentication.error) return authentication.error;
  if (
    !(["Vendor", "Venue"] as const).includes(authentication.session.user.role as "Vendor" | "Venue")
  ) {
    return NextResponse.json({ message: "A business account is required." }, { status: 403 });
  }
  const parsed = profileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.services.some((service) => !isVendorService(service))) {
    const issue = parsed.success ? null : parsed.error.issues[0];
    const bioIssue = parsed.success
      ? null
      : parsed.error.issues.find((item) => item.path[0] === "bio" && item.code === "too_small");
    const countryMissing = parsed.success
      ? false
      : parsed.error.issues.some(
          (item) => item.path[0] === "countryCode" || item.path[0] === "serviceArea",
        );
    const invalidService = parsed.success
      ? parsed.data.services.some((service) => !isVendorService(service))
      : false;
    const message = countryMissing
      ? "Please select your service area country."
      : bioIssue
        ? "Business description must contain at least 30 characters."
        : invalidService || issue?.path[0] === "services"
          ? "Please select at least one service."
          : issue?.path[0] === "businessName"
            ? "Please enter your business name."
            : issue?.path[0] === "contactName"
              ? "Please enter your contact name."
              : "Please complete all required vendor profile details.";
    return NextResponse.json(
      {
        message,
      },
      { status: 400 },
    );
  }
  if (authentication.session.user.role === "Venue" && !parsed.data.services.includes("Venue")) {
    return NextResponse.json(
      { message: "A venue account must include the Venue service." },
      { status: 400 },
    );
  }
  if (
    authentication.session.user.role === "Venue" &&
    parsed.data.services.includes(weddingPlanningService)
  ) {
    return NextResponse.json(
      { message: "Venue accounts cannot offer wedding-planning management." },
      { status: 400 },
    );
  }
  const phone = parsePhoneNumberFromString(parsed.data.phoneNumber);
  if (!phone?.isValid()) {
    return NextResponse.json(
      { message: "Enter a valid phone number with country code." },
      { status: 400 },
    );
  }
  const mediaUrls = [parsed.data.profileImage, ...parsed.data.portfolioImages].filter(Boolean);
  const mediaIds = mediaUrls.map((url) => new ObjectId(url.split("/").at(-1)!));
  const ownedMediaCount = await mongoDb.collection("vendorMedia.files").countDocuments({
    _id: { $in: mediaIds },
    "metadata.ownerUserId": authentication.session.user.id,
  });
  if (ownedMediaCount !== mediaIds.length) {
    return NextResponse.json({ message: "One or more images are not available." }, { status: 400 });
  }
  await ensureMongoIndexes();
  const {
    currency: selectedCurrency,
    firstName,
    lastName,
    phoneNumber: _phoneNumber,
    ...profileData
  } = parsed.data;
  void _phoneNumber;
  if (selectedCurrency) {
    try {
      await lockCurrencyPreference(authentication.session.user.email, selectedCurrency);
    } catch (error) {
      return NextResponse.json(
        { message: error instanceof Error ? error.message : "Currency could not be saved." },
        { status: 409 },
      );
    }
  }
  try {
    await mongoDb.collection("user").updateOne(
      { email: authentication.session.user.email },
      {
        $set: {
          firstName,
          lastName,
          name: `${firstName} ${lastName}`,
          phoneNumber: phone.number,
          updatedAt: new Date(),
        },
      },
    );
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      return NextResponse.json({ message: "That phone number is already in use." }, { status: 409 });
    }
    throw error;
  }
  const now = new Date();
  const profile = await mongoDb.collection("vendorProfiles").findOneAndUpdate(
    { ownerUserId: authentication.session.user.id },
    {
      $set: { ...profileData, published: true, updatedAt: now },
      $setOnInsert: { ownerUserId: authentication.session.user.id, createdAt: now },
    },
    { upsert: true, returnDocument: "after" },
  );
  return NextResponse.json(publicProfile(profile!));
}
