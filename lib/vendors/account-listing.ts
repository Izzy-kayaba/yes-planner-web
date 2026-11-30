import "server-only";

import { parsePhoneNumberFromString } from "libphonenumber-js";
import { detectCountry } from "@/lib/country";
import { currencyForCountry } from "@/lib/currency";
import { ensureMongoIndexes, mongoDb } from "@/lib/mongodb";

export function vendorAccountCountry(request: Request, phoneNumber: string) {
  const country = parsePhoneNumberFromString(phoneNumber)?.country ?? detectCountry(request);
  return /^[A-Z]{2}$/.test(country) ? country : "";
}

/** Create the initial card once. Never republish, rename or replace a listing that already exists. */
export async function ensureVendorAccountListing(
  ownerUserId: string,
  publicBusinessName: string,
  countryCode: string,
) {
  await ensureMongoIndexes();
  const profiles = mongoDb.collection("vendorProfiles");
  const now = new Date();
  const owner = { ownerUserId };
  try {
    await profiles.updateOne(
      owner,
      {
        $setOnInsert: {
          ...owner,
          businessName: publicBusinessName,
          contactName: "",
          bio: "",
          services: [],
          serviceArea: "",
          countryCode,
          priceCurrency: currencyForCountry(countryCode),
          seeded: false,
          published: true,
          accountGenerated: true,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true },
    );
  } catch (error) {
    // A simultaneous setup request can win the unique owner index race.
    if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) {
      throw error;
    }
    if (!(await profiles.findOne(owner, { projection: { _id: 1 } }))) throw error;
  }
}
