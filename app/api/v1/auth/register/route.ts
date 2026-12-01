import { auth } from "@/lib/auth";
import { createRegistrationHandler } from "@/lib/auth/register-handler";
import { scheduleSignupWelcome } from "@/lib/auth/schedule-signup-welcome";
import { isSelfServiceRole } from "@/lib/auth/roles";
import { ensureMongoIndexes, mongoDb } from "@/lib/mongodb";

import { ensureVendorAccountListing, vendorAccountCountry } from "@/lib/vendors/account-listing";

const users = mongoDb.collection("user");

// Keep registration checks shared so account creation applies the same role and phone rules.
export const POST = createRegistrationHandler({
  ensureIndexes: ensureMongoIndexes,
  isAllowedRole: isSelfServiceRole,
  findUser: (query) => users.findOne(query, { projection: { _id: 1 } }),
  signUp: ({ email, password, name, headers, callbackURL }) =>
    auth.api.signUpEmail({
      body: { email, password, name, callbackURL },
      headers,
      asResponse: true,
    }),
  updateUser: async (email, details) => {
    await users.updateOne({ email }, { $set: { ...details, updatedAt: new Date() } });
  },
  provisionVendorListing: async (email, businessName, phoneNumber, request) => {
    const user = await users.findOne({ email, role: "Vendor" }, { projection: { _id: 1 } });
    if (!user) throw new Error("Vendor account not found after registration.");
    await ensureVendorAccountListing(
      String(user._id),
      businessName,
      vendorAccountCountry(request, phoneNumber),
    );
  },
  scheduleWelcome: (email, accountType) => {
    if (isSelfServiceRole(accountType)) scheduleSignupWelcome(email, accountType);
  },
  reportError: (error) => {
    console.error("Registration failed", {
      name: error instanceof Error ? error.name : "UnknownError",
      message: error instanceof Error ? error.message : "Unknown registration error",
    });
  },
});
