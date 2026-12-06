export type FacebookProfile = {
  id?: string;
  name?: string;
  email?: string;
  email_verified?: boolean;
};

// Retain recognition for older accounts created before Facebook email was required.
export function isSyntheticFacebookEmail(email: string | null | undefined) {
  return Boolean(email && email.endsWith("@facebook.yesplanner.invalid"));
}

export function mapFacebookProfile(profile: FacebookProfile) {
  const id = profile.id?.trim();
  const email = profile.email?.trim().toLowerCase();
  // Facebook may omit email. Do not create an account with a fake, non-deliverable address;
  // the user must use an email-capable sign-in method before the platform can verify them.
  if (!id || !email) return null;
  return {
    id,
    name: profile.name?.trim() || `Facebook user ${id}`,
    email,
    emailVerified: profile.email_verified === true,
  };
}
