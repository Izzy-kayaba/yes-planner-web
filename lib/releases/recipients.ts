import { digest, type CustomerAudience } from "./content.ts";

export function normalizedEmail(value: unknown) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  return email.length <= 254 && /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(email) ? email : "";
}

export function emailSet(value = "") {
  return new Set(value.split(",").map(normalizedEmail).filter(Boolean));
}

export function emailFingerprint(email: string) {
  return digest(`yes-planner-release-email:${email}`);
}

export type OwnerIdentity = { id: string; email: string };

export function releaseOwnerIdentity(
  id: string | undefined,
  address: string | undefined,
): OwnerIdentity | undefined {
  const email = normalizedEmail(address);
  return id && /^[0-9a-f]{24}$/i.test(id) && email ? { id: id.toLowerCase(), email } : undefined;
}

export function audienceDecision(
  user: Record<string, unknown>,
  excluded: ReadonlySet<string>,
  suppressed: ReadonlySet<string>,
  owner?: OwnerIdentity,
) {
  const email = normalizedEmail(user.email);
  const domain = email.split("@")[1];
  if (
    !email ||
    /(?:^|\.)(?:invalid|localhost|test|example|example\.com|example\.net|example\.org)$/.test(
      domain,
    ) ||
    domain === "resend.dev" ||
    excluded.has(email) ||
    user.isTest === true ||
    user.testAccount === true ||
    user.isTestAccount === true
  )
    return { reason: "test_or_invalid" } as const;
  const role = user.accountType ?? (user.role === "Planner" ? "Vendor" : user.role);
  const isOwner = Boolean(owner && String(user._id) === owner.id && email === owner.email);
  const isStaff =
    (Array.isArray(user.platformRoles) && user.platformRoles.length > 0) ||
    (user.role != null &&
      !["Couple", "Vendor", "Venue", "Planner", "Guest"].includes(String(user.role)));
  const customer: CustomerAudience | undefined =
    role === "Couple"
      ? "couple"
      : role === "Vendor"
        ? "vendor"
        : role === "Venue"
          ? "venue"
          : undefined;
  if (
    user.banned === true ||
    user.disabled === true ||
    user.deletedAt != null ||
    user.emailVerified !== true ||
    (!isOwner && (isStaff || !customer || email === owner?.email))
  ) {
    return { reason: "ineligible" } as const;
  }
  if (user.releaseUpdates === false) return { reason: "opted_out", email } as const;
  if (user.releaseUpdates !== true) return { reason: "no_opt_in" } as const;
  if (suppressed.has(emailFingerprint(email))) return { reason: "suppressed" } as const;
  return {
    reason: "eligible",
    email,
    audience: isOwner ? ("owner" as const) : customer!,
    language: user.releaseLanguage === "fr" ? "fr" : "en",
  } as const;
}

export async function providerSuppressions(apiKey: string, transport = fetch) {
  const result = new Set<string>();
  const cursors = new Set<string>();
  const url = new URL("https://api.resend.com/suppressions");
  const deadline = AbortSignal.timeout(8000);
  for (;;) {
    const response = await transport(url, {
      cache: "no-store",
      redirect: "error",
      signal: deadline,
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!response.ok) throw new Error("suppression_lookup_failed");
    const page = await response.json();
    if (typeof page?.has_more !== "boolean" || !Array.isArray(page.data)) {
      throw new Error("suppression_response_invalid");
    }
    for (const row of page.data) {
      const email = normalizedEmail(row?.email);
      if (!email) throw new Error("suppression_address_invalid");
      result.add(emailFingerprint(email));
    }
    if (!page.has_more) return result;
    const next = page.data.at(-1)?.id;
    if (typeof next !== "string" || cursors.has(next))
      throw new Error("suppression_cursor_invalid");
    cursors.add(next);
    url.searchParams.set("after", next);
  }
}
