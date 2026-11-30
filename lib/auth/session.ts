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
  options: { allowIncompleteProfile?: boolean } = {},
): Promise<ApiSessionResult> {
  const session = await getAuthorizedSession(requestHeaders);
  if (!session) {
    return { error: NextResponse.json({ message: "Authentication required." }, { status: 401 }) };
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
  return { session };
}

export async function requirePageRole(allowedRoles?: readonly PlatformRole[]) {
  const session = await getAuthorizedSession();
  if (!session) redirect("/login");
  // Send signed-in users without permission to their own settings area, not a protected page.
  if (allowedRoles && !allowedRoles.includes(session.user.role)) redirect("/settings");
  return session;
}
