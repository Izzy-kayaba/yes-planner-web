import { NextResponse } from "next/server";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { z } from "zod";
import { requireApiSession } from "@/lib/auth/session";
import { submitVendorClaim, VendorClaimError } from "@/lib/vendors/claims";
import { mongoDb } from "@/lib/mongodb";

// Create a pending claim for the authenticated business account; admins decide the outcome.
export async function POST(request: Request) {
  const authentication = await requireApiSession(request.headers, {
    allowIncompleteProfile: true,
    allowUnverified: true,
    allowUnpaidPlan: true,
  });
  if (authentication.error) return authentication.error;
  if (!["Vendor", "Venue"].includes(authentication.session.user.role)) {
    return NextResponse.json({ message: "A business account is required." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const profileId = typeof body?.profileId === "string" ? body.profileId : "";
  const details = z
    .object({
      firstName: z.string().trim().min(2).max(80),
      lastName: z.string().trim().min(2).max(80),
      phoneNumber: z.string().trim().min(1).max(40),
    })
    .safeParse(body);
  const phone = details.success
    ? parsePhoneNumberFromString(details.data.phoneNumber)
    : undefined;
  if (!details.success || !phone?.isValid()) {
    return NextResponse.json(
      { message: "Enter your first name, last name and a valid phone number." },
      { status: 400 },
    );
  }
  try {
    try {
      await mongoDb.collection("user").updateOne(
        { email: authentication.session.user.email },
        {
          $set: {
            firstName: details.data.firstName,
            lastName: details.data.lastName,
            name: `${details.data.firstName} ${details.data.lastName}`,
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
    const result = await submitVendorClaim(profileId, authentication.session.user.id);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof VendorClaimError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
