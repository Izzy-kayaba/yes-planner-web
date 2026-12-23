import { z } from "zod";
import { requireApiSession } from "@/lib/auth/session";
import { mongoDb } from "@/lib/mongodb";

const preference = z.object({ enabled: z.boolean(), language: z.enum(["en", "fr"]) }).strict();

export async function GET(request: Request) {
  const auth = await requireApiSession(request.headers, { allowUnpaidPlan: true });
  if ("error" in auth) return auth.error;
  const account = await mongoDb.collection("user").findOne(
    { email: auth.session.user.email },
    {
      projection: { releaseUpdates: 1, releaseLanguage: 1 },
    },
  );
  if (!account) return new Response(null, { status: 404 });
  return Response.json({
    enabled: account.releaseUpdates === true,
    language:
      account.releaseLanguage === "fr" || account.releaseLanguage === "en"
        ? account.releaseLanguage
        : null,
  });
}

export async function PATCH(request: Request) {
  const auth = await requireApiSession(request.headers, { allowUnpaidPlan: true });
  if ("error" in auth) return auth.error;
  const parsed = preference.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { enabled, language } = parsed.data;
  const result = await mongoDb.collection("user").updateOne(
    { email: auth.session.user.email },
    {
      $set: { releaseUpdates: enabled, releaseLanguage: language },
    },
  );
  return new Response(null, { status: result.matchedCount ? 204 : 404 });
}
