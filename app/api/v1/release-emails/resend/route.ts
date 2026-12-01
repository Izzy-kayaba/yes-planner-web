import { mongoDb } from "@/lib/mongodb";
import { emailFingerprint, normalizedEmail } from "@/lib/releases/recipients";
import { reconcileDelivery } from "@/lib/releases/store";
import { productionRuntime, rawWebhookBody, resendEvent } from "@/lib/releases/triggers";

export async function POST(request: Request) {
  if (!productionRuntime()) return new Response(null, { status: 404 });
  const raw = await rawWebhookBody(request);
  const event =
    raw !== null &&
    resendEvent(raw, request.headers, process.env.RELEASE_EMAIL_RESEND_WEBHOOK_SECRET);
  if (!event) return new Response(null, { status: 401 });
  const states = {
    "email.sent": "accepted",
    "email.delivered": "accepted",
    "email.suppressed": "skipped",
    "email.failed": "failed",
    "email.bounced": "failed",
  } as const;
  const state =
    typeof event.type === "string" && Object.hasOwn(states, event.type)
      ? states[event.type as keyof typeof states]
      : null;
  const id = event.data?.tags?.release_delivery;
  const providerId = event.data?.email_id;
  const email =
    Array.isArray(event.data?.to) &&
    event.data.to.length === 1 &&
    normalizedEmail(event.data.to[0]);
  if (
    !state ||
    typeof id !== "string" ||
    !/^[a-f0-9]{64}$/.test(id) ||
    typeof providerId !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(providerId) ||
    !email
  ) {
    return new Response(null, { status: 204 });
  }
  try {
    await reconcileDelivery(mongoDb, id, emailFingerprint(email), providerId, state);
    return new Response(null, { status: 204 });
  } catch {
    console.error("Release email reconciliation could not be stored");
    return new Response(null, { status: 503 });
  }
}
