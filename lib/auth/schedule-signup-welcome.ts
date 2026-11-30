import "server-only";

import { after } from "next/server";
import { isSignupWelcomeConfigured, sendSignupWelcomeEmail } from "@/lib/email";
import { mongoDb } from "@/lib/mongodb";
import { deliverSignupWelcome, type WelcomeAccountType } from "@/lib/auth/signup-welcome";

export function scheduleSignupWelcome(email: string, accountType: WelcomeAccountType) {
  if (process.env.WELCOME_EMAILS_ENABLED !== "true") return;
  if (!isSignupWelcomeConfigured()) {
    console.error("Signup welcome email is enabled but sender or reply address is not configured.");
    return;
  }
  const recipient = email.trim().toLowerCase();
  const users = mongoDb.collection("user");
  const target = { email: recipient, accountType };
  after(() =>
    deliverSignupWelcome(
      { email: recipient, accountType },
      {
        // Claim exactly once on the account itself. Do not retry an ambiguous provider failure.
        claim: async () =>
          (
            await users.updateOne(
              {
                ...target,
                role: accountType,
                "platformRoles.0": { $exists: false },
                signupWelcome: { $exists: false },
              },
              { $set: { signupWelcome: { status: "sending", attemptedAt: new Date() } } },
            )
          ).modifiedCount === 1,
        send: () => sendSignupWelcomeEmail(recipient, accountType),
        finish: async (status) => {
          await users.updateOne(
            { ...target, "signupWelcome.status": "sending" },
            { $set: { "signupWelcome.status": status, "signupWelcome.finishedAt": new Date() } },
          );
        },
        report: (error) => {
          console.error("Signup welcome email could not be completed", {
            accountType,
            name: error instanceof Error ? error.name : "UnknownError",
          });
        },
      },
    ),
  );
}
