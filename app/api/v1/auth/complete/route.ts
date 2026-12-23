import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { requireApiSession, requiresOnboarding } from "@/lib/auth/session";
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
  const callbackUrl = new URL(request.url);
  if (callbackUrl.searchParams.get("error") === "email_not_verified") {
    const response = NextResponse.redirect(new URL("/login?notice=verify-email", request.url));
    response.cookies.delete("yes-pending-account-type");
    response.cookies.delete("yes-pending-role");
    response.cookies.delete("yes-pending-profile-claim");
    response.cookies.delete("yes-auth-intent");
    return response;
  }
  const authentication = await requireApiSession(request.headers, {
    allowIncompleteProfile: true,
    allowUnverified: true,
    allowUnpaidPlan: true,
  });
  if ("error" in authentication) return NextResponse.redirect(new URL("/login?notice=verify-email", request.url));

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
        accountType: 1,
        platformRoles: 1,
        currency: 1,
        currencyPreferenceSet: 1,
        emailVerified: 1,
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

  let verificationDeliveryFailed = false;
  const isSignup = authIntent?.startsWith("register:") === true;
  if (isSignup && user?.emailVerified !== true) {
    try {
      const delivery = await auth.api.sendVerificationEmail({
        body: {
          email: authentication.session.user.email,
          callbackURL: "/api/v1/auth/complete",
        },
        headers: request.headers,
      });
      verificationDeliveryFailed = Boolean(delivery && "error" in delivery && delivery.error);
    } catch {
      verificationDeliveryFailed = true;
    }
  }

  const isPlatformUser =
    user?.role === "SystemAdmin" ||
    (Array.isArray(user?.platformRoles) && user.platformRoles.length > 0);
  const callbackAccountType = callbackUrl.searchParams.get("accountType");
  const createdAt = user?.createdAt instanceof Date ? user.createdAt.getTime() : 0;
  const recentUnassignedSocialAccount =
    user?.role === "Couple" &&
    !user?.accountType &&
    createdAt > Date.now() - 24 * 60 * 60 * 1000;
  const accountTypeToApply = recentUnassignedSocialAccount
    ? isSelfServiceRole(requestedAccountType)
      ? requestedAccountType
      : isSelfServiceRole(callbackAccountType)
        ? callbackAccountType
        : undefined
    : undefined;
  const resolvedAccountType = accountTypeToApply ?? user?.accountType ?? user?.role;
  if (!isPlatformUser && accountTypeToApply) {
    await mongoDb.collection("user").updateOne(
      { email: authentication.session.user.email },
      {
        $set: {
          accountType: accountTypeToApply,
          role: accountTypeToApply,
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
    (accountTypeToApply === "Vendor" || accountTypeToApply === "Venue")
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
    isSelfServiceRole(accountTypeToApply) &&
    isNewSocialWelcomeRegistration(authIntent, user?.createdAt)
  ) {
    scheduleSignupWelcome(authentication.session.user.email, accountTypeToApply);
  }

  const shouldFinishOnboarding =
    !isPlatformUser &&
    (isSignup || (await requiresOnboarding(authentication.session)));
  const destination = isPlatformUser
    ? "/admin"
    : claimSubmissionFailed
      ? "/vendor?claimSubmission=failed"
      : authentication.session.user.emailVerified !== true && isSignup
        ? `/verify-email?delivery=${verificationDeliveryFailed ? "failed" : "sent"}`
      : shouldFinishOnboarding
        ? "/onboarding"
        : authentication.session.user.emailVerified !== true
          ? "/verify-email"
          : resolvedAccountType === "Vendor" || resolvedAccountType === "Venue"
            ? "/vendor"
            : "/dashboard";
  const response = NextResponse.redirect(new URL(destination, request.url));
  response.cookies.delete("yes-pending-account-type");
  response.cookies.delete("yes-pending-role");
  response.cookies.delete("yes-pending-profile-claim");
  response.cookies.delete("yes-auth-intent");
  return response;
}
