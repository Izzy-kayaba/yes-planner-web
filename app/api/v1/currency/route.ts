import { NextResponse } from "next/server";
import { appendZaPath, detectCountry } from "@/lib/country";
import { currencyForCountry } from "@/lib/currency";
import { getAuthorizedSession } from "@/lib/auth/session";
import { mongoDb } from "@/lib/mongodb";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const country = detectCountry(request);
  let userCurrency: unknown;
  try {
    const session = await getAuthorizedSession(request.headers);
    if (session) {
      const user = await mongoDb.collection("user").findOne(
        { email: session.user.email.toLowerCase() },
        { projection: { currency: 1 } },
      );
      userCurrency = user?.currency;
    }
  } catch {
    // Keep public pages and onboarding usable if the account store is temporarily unavailable.
  }
  const selectedCurrency = userCurrency === "ZAR" || userCurrency === "USD"
    ? userCurrency
    : currencyForCountry(country);
  return NextResponse.json(
    {
      country: country || null,
      currency: selectedCurrency,
      southAfrican: country === "ZA",
      regionalPath: appendZaPath("/", country),
    },
    { headers: { "Cache-Control": "private, max-age=3600" } },
  );
}
