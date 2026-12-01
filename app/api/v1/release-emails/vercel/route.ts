import { mongoDb } from "@/lib/mongodb";
import { productionOrigin } from "@/lib/releases/content";
import { rememberPromotion } from "@/lib/releases/store";
import {
  activationTime,
  productionRuntime,
  promotionEvent,
  rawWebhookBody,
} from "@/lib/releases/triggers";

export async function POST(request: Request) {
  if (!productionRuntime() || new URL(request.url).host !== new URL(productionOrigin).host) {
    return new Response(null, { status: 404 });
  }
  const raw = await rawWebhookBody(request);
  if (raw === null) return new Response(null, { status: 400 });
  const event = promotionEvent(
    raw,
    request.headers.get("x-vercel-signature"),
    process.env.RELEASE_EMAIL_VERCEL_WEBHOOK_SECRET,
    process.env.VERCEL_PROJECT_ID!,
    process.env.RELEASE_EMAIL_VERCEL_TEAM_ID,
    activationTime(),
  );
  if (event.status === "unauthorized") return new Response(null, { status: 401 });
  if (event.status !== "candidate") {
    console.info("Release email promotion", { status: event.status });
    return Response.json({ status: event.status });
  }
  if (process.env.RELEASE_EMAILS_ENABLED !== "true") {
    console.info("Release email promotion", { status: "disabled" });
    return Response.json({ status: "disabled" });
  }
  try {
    const inserted = await rememberPromotion(
      mongoDb,
      event.deploymentId,
      event.eventId,
      event.promotedAt,
    );
    return Response.json({ status: inserted ? "received" : "duplicate" });
  } catch {
    console.error("Release email promotion could not be stored");
    return new Response(null, { status: 503 });
  }
}
