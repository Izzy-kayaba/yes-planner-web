import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { isSelfServiceRole } from "@/lib/auth/roles";
import { isExistingGoogleRegistration } from "@/lib/auth/social-registration";
import { isNewSocialWelcomeRegistration } from "@/lib/auth/signup-welcome";
import { scheduleSignupWelcome } from "@/lib/auth/schedule-signup-welcome";
import { detectCountry } from "@/lib/country";
import { currencyForCountry } from "@/lib/currency";
import { mongoDb } from "@/lib/mongodb";
import { VendorClaimError, submitVendorClaim } from "@/lib/vendors/claims";

// Finish the browser sign-up intent after authentication, then clear its temporary cookies.
export async function GET(request: Request) {
  const authentication = await requireApiSession(request.headers, { allowIncompleteProfile: true });
  if ("error" in authentication) return NextResponse.redirect(new URL("/login", request.url));

  const cookieStore = await cookies();
  const requestedAccountType =
    cookieStore.get("yes-pending-account-type")?.value ??
    cookieStore.get("yes-pending-role")?.value;
  const authIntent = cookieStore.get("yes-auth-intent")?.value;
  const requestedProfileClaim = cookieStore.get("yes-pending-profile-claim")?.value;
  const user = await mongoDb.collection("user").findOne(
    { email: authentication.session.user.email.toLowerCase() },
    {
      projection: {
        createdAt: 1,
        role: 1,
        platformRoles: 1,
        currency: 1,
        currencyPreferenceSet: 1,
      },
    },
  );
  const existingGoogleAccount = isExistingGoogleRegistration(authIntent, user?.createdAt);

  if (existingGoogleAccount) {
    const response = NextResponse.redirect(new URL("/register?notice=account-exists", request.url));
    response.cookies.delete("yes-pending-account-type");
    response.cookies.delete("yes-pending-role");
    response.cookies.delete("yes-auth-intent");
    return response;
  }

  const isPlatformUser =
    user?.role === "SystemAdmin" ||
    (Array.isArray(user?.platformRoles) && user.platformRoles.length > 0);
  if (!isPlatformUser && isSelfServiceRole(requestedAccountType)) {
    await mongoDb.collection("user").updateOne(
      { email: authentication.session.user.email },
      {
        $set: {
          accountType: requestedAccountType,
          role: requestedAccountType,
          updatedAt: new Date(),
        },
      },
    );
  }

  // Give a new account the location-based starting currency without locking it;
  // onboarding remains the place where the user confirms the permanent choice.
  if (user?.currencyPreferenceSet !== true && !user?.currency) {
    await mongoDb
      .collection("user")
      .updateOne(
        { email: authentication.session.user.email },
        { $set: { currency: currencyForCountry(detectCountry(request)), updatedAt: new Date() } },
      );
  }

  let claimSubmissionFailed = false;
  if (
    requestedProfileClaim &&
    (requestedAccountType === "Vendor" || requestedAccountType === "Venue")
  ) {
    try {
      await submitVendorClaim(requestedProfileClaim, authentication.session.user.id);
    } catch (error) {
      if (!(error instanceof VendorClaimError)) throw error;
      claimSubmissionFailed = true;
    }
  }

  if (
    !isPlatformUser &&
    isSelfServiceRole(requestedAccountType) &&
    isNewSocialWelcomeRegistration(authIntent, user?.createdAt)
  ) {
    scheduleSignupWelcome(authentication.session.user.email, requestedAccountType);
  }

  const destination = isPlatformUser
    ? "/admin"
    : claimSubmissionFailed
      ? "/vendor?claimSubmission=failed"
      : "/dashboard";
  const response = NextResponse.redirect(new URL(destination, request.url));
  response.cookies.delete("yes-pending-account-type");
  response.cookies.delete("yes-pending-role");
  response.cookies.delete("yes-pending-profile-claim");
  response.cookies.delete("yes-auth-intent");
  return response;
}
