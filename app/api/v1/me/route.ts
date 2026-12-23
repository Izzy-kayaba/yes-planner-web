import { parsePhoneNumberFromString } from "libphonenumber-js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isSyntheticFacebookEmail } from "@/lib/auth/facebook";
import { requireApiSession } from "@/lib/auth/session";
import { detectCountry } from "@/lib/country";
import { currencyForCountry } from "@/lib/currency";
import { mongoDb } from "@/lib/mongodb";

import { ensureVendorAccountListing, vendorAccountCountry } from "@/lib/vendors/account-listing";

const profileSchema = z.object({
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(2).max(80),
  phoneNumber: z.string().trim(),
  whatsappNotifications: z.boolean().optional(),
  publicBusinessName: z.string().trim().min(2).max(160).optional(),
});

function profile(document: Record<string, unknown>, request?: Request) {
  const storedCurrency =
    document.currency === "ZAR" || document.currency === "USD"
      ? document.currency
      : currencyForCountry(request ? detectCountry(request) : null);
  const email = String(document.email ?? "");
  return {
    id: String(document._id),
    name: document.name,
    firstName: document.firstName ?? "",
    lastName: document.lastName ?? "",
    email,
    emailUnavailable: isSyntheticFacebookEmail(email),
    emailVerified: document.emailVerified === true,
    phoneNumber: document.phoneNumber ?? "",
    whatsappNotifications: document.whatsappNotifications === true,
    currency: storedCurrency,
    currencyPreferenceSet: document.currencyPreferenceSet === true,
    role: document.role,
    accountType: document.accountType ?? (document.role === "Planner" ? "Vendor" : document.role),
    platformRoles: Array.isArray(document.platformRoles) ? document.platformRoles : [],
    image: document.image ?? null,
  };
}

// Report linked login methods without exposing provider tokens or account records.
async function authenticationMethods(userId: string) {
  const accounts = await mongoDb
    .collection("account")
    .find({ userId }, { projection: { providerId: 1 } })
    .toArray();
  const providers = [...new Set(accounts.map((account) => String(account.providerId)))];
  return {
    linkedProviders: providers.filter((provider) => provider !== "credential"),
    hasPassword: providers.includes("credential"),
  };
}

function isDuplicateKeyError(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === 11000);
}

export async function GET(request: Request) {
  const authentication = await requireApiSession(request.headers, {
    allowIncompleteProfile: true,
    allowUnverified: true,
    allowUnpaidPlan: true,
  });
  if ("error" in authentication) return authentication.error;
  const user = await mongoDb
    .collection("user")
    .findOne({ email: authentication.session.user.email });
  if (!user) return NextResponse.json({ message: "User not found." }, { status: 404 });
  return NextResponse.json({
    ...profile(user, request),
    ...(await authenticationMethods(authentication.session.user.id)),
  });
}

export async function PATCH(request: Request) {
  const authentication = await requireApiSession(request.headers, {
    allowIncompleteProfile: true,
    allowUnverified: true,
    allowUnpaidPlan: true,
  });
  if ("error" in authentication) return authentication.error;
  const parsed = profileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: "Please provide valid profile details." }, { status: 400 });
  }
  const phone = parsePhoneNumberFromString(parsed.data.phoneNumber);
  if (!phone?.isValid()) {
    return NextResponse.json({ message: "Enter a valid phone number." }, { status: 400 });
  }
  const update = {
    firstName: parsed.data.firstName,
    lastName: parsed.data.lastName,
    name: `${parsed.data.firstName} ${parsed.data.lastName}`,
    phoneNumber: phone.number,
    ...(parsed.data.whatsappNotifications === undefined
      ? {}
      : {
          whatsappNotifications: parsed.data.whatsappNotifications,
        }),
    ...(authentication.session.user.role === "Vendor" && parsed.data.publicBusinessName
      ? {
          publicBusinessName: parsed.data.publicBusinessName,
        }
      : {}),
    updatedAt: new Date(),
  };
  let user;
  try {
    user = await mongoDb
      .collection("user")
      .findOneAndUpdate(
        { email: authentication.session.user.email },
        { $set: update },
        { returnDocument: "after" },
      );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json(
        { message: "That phone number is already in use." },
        { status: 409 },
      );
    }
    throw error;
  }
  if (user && authentication.session.user.role === "Vendor" && parsed.data.publicBusinessName) {
    await ensureVendorAccountListing(
      authentication.session.user.id,
      parsed.data.publicBusinessName,
      vendorAccountCountry(request, phone.number),
    );
  }
  if (!user) return NextResponse.json({ message: "User not found." }, { status: 404 });
  return NextResponse.json({
    ...profile(user, request),
    ...(await authenticationMethods(authentication.session.user.id)),
  });
}
