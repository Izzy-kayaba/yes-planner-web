import { parsePhoneNumberFromString } from "libphonenumber-js";
import { z } from "zod";

// Vendor signup has no personal-name fields; blank optional values must not fail validation.
const optionalPersonalName = z.preprocess(
  (value) => typeof value === "string" && !value.trim() ? undefined : value,
  z.string().trim().min(2).max(80).optional(),
);

const registrationSchema = z.object({
  firstName: optionalPersonalName,
  lastName: optionalPersonalName,
  email: z.string().trim().email().max(254),
  phoneNumber: z.string().trim(),
  password: z.string().min(8).max(128),
  publicBusinessName: z.string().trim().max(160).optional(),
  accountType: z.string().optional(),
  role: z.string().optional(),
}).superRefine((value, context) => {
  const accountType = value.accountType ?? value.role;
  if (accountType !== "Vendor" && !value.firstName) {
    context.addIssue({ code: "custom", path: ["firstName"], message: "Enter your first name." });
  }
  if (accountType !== "Vendor" && !value.lastName) {
    context.addIssue({ code: "custom", path: ["lastName"], message: "Enter your last name." });
  }
});

type Registration = z.infer<typeof registrationSchema>;

type RegistrationDependencies = {
  ensureIndexes(): Promise<void>;
  isAllowedRole(role: string): boolean;
  findUser(query: { email: string } | { phoneNumber: string }): Promise<unknown>;
  signUp(input: {
    email: string;
    password: string;
    name: string;
    headers: Headers;
    callbackURL?: string;
  }): Promise<Response>;
  updateUser(
    email: string,
    details: Partial<Omit<Registration, "email" | "password">>,
  ): Promise<void>;
  provisionVendorListing?(
    email: string,
    businessName: string,
    phoneNumber: string,
    request: Request,
  ): Promise<void>;
  scheduleWelcome?(email: string, accountType: string): void;
  reportError(error: unknown): void;
};

function json(message: string, status: number) {
  return Response.json({ message }, { status });
}

export function createRegistrationHandler(dependencies: RegistrationDependencies) {
  return async function register(request: Request) {
    // Validate the request shape and account role before performing database or auth operations.
    const parsed = registrationSchema.safeParse(await request.json().catch(() => null));
    const accountType = parsed.success ? (parsed.data.accountType ?? parsed.data.role) : undefined;
    if (!parsed.success || !dependencies.isAllowedRole(accountType ?? "")) {
      return json("Please provide valid registration details.", 400);
    }

    const publicBusinessName = parsed.data.publicBusinessName;
    if (accountType === "Vendor" && (!publicBusinessName || publicBusinessName.length < 2)) {
      return json("Enter the business name couples will see.", 400);
    }

    const phone = parsePhoneNumberFromString(parsed.data.phoneNumber);
    if (!phone?.isValid()) return json("Enter a valid phone number.", 400);

    // Create indexes before uniqueness checks so email and phone conflicts are enforced consistently.
    await dependencies.ensureIndexes();
    const email = parsed.data.email.toLowerCase();
    const phoneNumber = phone.number;

    if (await dependencies.findUser({ email })) {
      return json("An account already exists with this email. Sign in instead.", 409);
    }
    if (await dependencies.findUser({ phoneNumber })) {
      return json("Phone number already exists.", 409);
    }

    // Only the authentication provider call can fail transiently; report it and return a clear server error.
    let response: Response;
    try {
      response = await dependencies.signUp({
        email,
        password: parsed.data.password,
        name:
          [parsed.data.firstName, parsed.data.lastName].filter(Boolean).join(" ") ||
          publicBusinessName ||
          email.split("@")[0],
        headers: request.headers,
        callbackURL: "/api/v1/auth/complete",
      });
    } catch (error) {
      dependencies.reportError(error);
      return json("Account creation is temporarily unavailable. Please try again.", 500);
    }

    if (!response.ok) return response;

    // Save profile fields after auth creates the account, using its normalized email as the lookup key.
    await dependencies.updateUser(email, {
      ...(parsed.data.firstName ? { firstName: parsed.data.firstName } : {}),
      ...(parsed.data.lastName ? { lastName: parsed.data.lastName } : {}),
      phoneNumber,
      accountType,
      role: accountType,
      ...(accountType === "Vendor" && publicBusinessName ? { publicBusinessName } : {}),
    });
    if (accountType === "Vendor" && publicBusinessName) {
      try {
        await dependencies.provisionVendorListing?.(
          email,
          publicBusinessName,
          phoneNumber,
          request,
        );
      } catch (error) {
        // Signup already succeeded. The vendor workspace repairs provisioning on arrival.
        dependencies.reportError(error);
      }
    }
    // Welcome delivery is a side effect of completed registration, not part of its success.
    try {
      if (accountType) dependencies.scheduleWelcome?.(email, accountType);
    } catch (error) {
      dependencies.reportError(error);
    }
    // Preserve Better Auth's session cookie so the new user can continue into onboarding.
    return response;
  };
}
