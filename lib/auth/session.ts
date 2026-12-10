import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth, type AuthSession } from "@/lib/auth";
import {
  accountTypeFromStoredUser,
  isPlatformRole,
  type AccountType,
  type PlatformRole,
} from "@/lib/auth/roles";
import { mongoDb } from "@/lib/mongodb";
import { getBusinessPlanAccess } from "@/lib/billing/access";

export type AuthorizedSession = AuthSession & {
  user: AuthSession["user"] & { role: PlatformRole; accountType: AccountType | null };
};

type ApiSessionResult =
  { error: NextResponse; session?: never } | { error?: never; session: AuthorizedSession };

export async function getAuthorizedSession(requestHeaders?: Headers) {
  const session = await auth.api.getSession({ headers: requestHeaders ?? (await headers()) });
  if (!session) return null;
  // Use fresh account state so verification and suspension take effect without requiring a new session.
  const storedRecord = await mongoDb
    .collection("user")
    .findOne(
      { email: session.user.email },
      { projection: { banned: 1, role: 1, accountType: 1, emailVerified: 1 } },
    );
  if (storedRecord?.banned === true) return null;
  const storedUser = {
    ...session.user,
    emailVerified: storedRecord?.emailVerified === true,
    role: storedRecord?.role ?? session.user.role,
    accountType:
      storedRecord?.accountType ?? (session.user as { accountType?: unknown }).accountType,
  } as AuthSession["user"] & { accountType?: unknown };
  // System Admin is a platform role, not a business account type, so preserve it separately.
  if (storedUser.role === "SystemAdmin") {
    return {
      ...session,
      user: { ...storedUser, role: "SystemAdmin", accountType: null },
    } as AuthorizedSession;
  }
  // Convert legacy stored roles to a supported account type before using them for permissions.
  const accountType = accountTypeFromStoredUser(storedUser.role, storedUser.accountType);
  if (!accountType || !isPlatformRole(accountType)) return null;
  return {
    ...session,
    user: { ...storedUser, role: accountType, accountType },
  } as AuthorizedSession;
}

export async function requireApiSession(
  requestHeaders: Headers,
  options: { allowIncompleteProfile?: boolean; allowUnverified?: boolean; allowUnpaidPlan?: boolean } = {},
): Promise<ApiSessionResult> {
  const session = await getAuthorizedSession(requestHeaders);
  if (!session) {
    return { error: NextResponse.json({ message: "Authentication required." }, { status: 401 }) };
  }
  if (!options.allowUnverified && session.user.emailVerified !== true) {
    return {
      error: NextResponse.json(
        {
          code: "EMAIL_VERIFICATION_REQUIRED",
          message: "Verify your email address before using this feature.",
        },
        { status: 403 },
      ),
    };
  }
  if (!options.allowIncompleteProfile) {
    // A session alone is not enough for normal API use until onboarding provides a phone number.
    const user = await mongoDb
      .collection("user")
      .findOne({ email: session.user.email }, { projection: { phoneNumber: 1 } });
    if (!user?.phoneNumber) {
      return {
        error: NextResponse.json(
          { message: "Complete your profile and phone number before continuing." },
          { status: 403 },
        ),
      };
    }
  }
  const accountType = session.user.accountType;
  if (!options.allowUnpaidPlan && (accountType === "Vendor" || accountType === "Venue")) {
    const access = await getBusinessPlanAccess(session.user.email, accountType);
    if (!access.allowed) {
      return {
        error: NextResponse.json(
          {
            code: "BUSINESS_SUBSCRIPTION_REQUIRED",
            message: `Your trial has ended. An active ${accountType} subscription is required to use business features. Open Billing to continue.`,
          },
          { status: 402 },
        ),
      };
    }
  }
  return { session };
}

export async function requiresOnboarding(session: AuthorizedSession) {
  if (!(session.user.role === "Couple" || session.user.role === "Vendor" || session.user.role === "Venue")) {
    return false;
  }
  const user = await mongoDb.collection("user").findOne(
    { email: session.user.email },
    { projection: { firstName: 1, lastName: 1, phoneNumber: 1 } },
  );
  if (!user?.firstName || !user?.lastName || !user?.phoneNumber) return true;
  if (session.user.role === "Couple") {
    const wedding = await mongoDb
      .collection("weddingProfiles")
      .findOne({ ownerUserId: session.user.id }, { projection: { _id: 1 } });
    return !wedding;
  }
  if (session.user.role === "Vendor" || session.user.role === "Venue") {
    const [profile, pendingClaim] = await Promise.all([
      mongoDb.collection("vendorProfiles").findOne(
        { ownerUserId: session.user.id },
        { projection: { businessName: 1, contactName: 1, bio: 1, services: 1, serviceArea: 1, countryCode: 1 } },
      ),
      mongoDb.collection("vendorClaims").findOne(
        { claimantUserId: session.user.id, status: "Pending" },
        { projection: { _id: 1 } },
      ),
    ]);
    if (pendingClaim) return false;
    return !(
      profile &&
      typeof profile.businessName === "string" &&
      profile.businessName.trim().length >= 2 &&
      typeof profile.contactName === "string" &&
      profile.contactName.trim().length >= 2 &&
      typeof profile.bio === "string" &&
      profile.bio.trim().length >= 30 &&
      typeof profile.serviceArea === "string" &&
      profile.serviceArea.trim().length >= 2 &&
      typeof profile.countryCode === "string" &&
      profile.countryCode.length === 2 &&
      Array.isArray(profile.services) &&
      profile.services.length > 0
    );
  }
  return false;
}

export async function requirePageRole(
  allowedRoles?: readonly PlatformRole[],
  options: { allowUnverified?: boolean; allowIncompleteProfile?: boolean; allowUnpaidPlan?: boolean } = {},
) {
  const session = await getAuthorizedSession();
  if (!session) redirect("/login");
  // Send signed-in users without permission to their own settings area, not a protected page.
  if (allowedRoles && !allowedRoles.includes(session.user.role)) redirect("/settings");
  if (!options.allowUnverified && session.user.emailVerified !== true) {
    redirect((await requiresOnboarding(session)) ? "/onboarding" : "/verify-email");
  }
  if (
    !options.allowIncompleteProfile &&
    session.user.emailVerified === true &&
    (session.user.role === "Couple" || session.user.role === "Vendor" || session.user.role === "Venue")
  ) {
    const user = await mongoDb.collection("user").findOne(
      { email: session.user.email },
      { projection: { firstName: 1, lastName: 1, phoneNumber: 1 } },
    );
    if (!user?.firstName || !user?.lastName || !user?.phoneNumber) redirect("/onboarding");
  }
  if (
    !options.allowUnpaidPlan &&
    (session.user.role === "Vendor" || session.user.role === "Venue")
  ) {
    const access = await getBusinessPlanAccess(session.user.email, session.user.role);
    if (!access.allowed) redirect("/billing");
  }
  return session;
}
