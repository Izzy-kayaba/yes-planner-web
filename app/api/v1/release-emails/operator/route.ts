import { z } from "zod";
import { isEmailConfigured, sendReleaseEmail } from "@/lib/email";
import { mongoDb } from "@/lib/mongodb";
import {
  customerAudiences,
  digest,
  notesFingerprint,
  renderRelease,
  versionPattern,
} from "@/lib/releases/content";
import { attemptDelivery } from "@/lib/releases/delivery";
import { emailFingerprint, emailSet, normalizedEmail } from "@/lib/releases/recipients";
import { audienceFilters, buildNotes, buildRelease } from "@/lib/releases/runtime";
import {
  claimTestRecipient,
  previewCounts,
  releaseCollections,
  releaseCounts,
  setReleasePause,
} from "@/lib/releases/store";
import { productionRuntime, rawWebhookBody, sameSecret } from "@/lib/releases/triggers";

export const maxDuration = 60;

const input = z.discriminatedUnion("mode", [
  z
    .object({
      mode: z.literal("preview"),
      language: z.enum(["en", "fr"]).default("en"),
      audience: z.enum(customerAudiences),
    })
    .strict(),
  z.object({
    mode: z.literal("test"),
    language: z.enum(["en", "fr"]).default("en"),
    recipient: z.string().max(254),
    audience: z.enum(customerAudiences),
  }),
  z.object({ mode: z.literal("counts"), version: z.string().regex(versionPattern) }),
  z.object({ mode: z.literal("pause"), paused: z.boolean() }),
]);

export async function POST(request: Request) {
  if (
    !productionRuntime() ||
    !process.env.RELEASE_EMAIL_OPERATOR_SECRET ||
    !sameSecret(
      request.headers.get("authorization"),
      `Bearer ${process.env.RELEASE_EMAIL_OPERATOR_SECRET}`,
    )
  ) {
    return new Response(null, { status: 404 });
  }
  const raw = await rawWebhookBody(request);
  let value: unknown;
  try {
    value = JSON.parse(raw ?? "");
  } catch {
    return new Response(null, { status: 400 });
  }
  const parsed = input.safeParse(value);
  if (!parsed.success) return new Response(null, { status: 400 });
  const body = parsed.data;
  try {
    if (body.mode === "pause") {
      await setReleasePause(mongoDb, body.paused);
      return Response.json({ status: body.paused ? "paused" : "resumed" });
    }
    if (body.mode === "counts") {
      return Response.json(await releaseCounts(mongoDb, body.version));
    }
    if (body.mode === "preview") {
      return Response.json({
        status: buildNotes ? "preview" : buildRelease.reason,
        counts: await previewCounts(mongoDb, await audienceFilters(), body.audience),
        message: buildNotes && renderRelease(buildNotes, body.language, body.audience),
      });
    }
    const email = normalizedEmail(body.recipient);
    if (
      process.env.RELEASE_EMAIL_TEST_ENABLED !== "true" ||
      !email ||
      !emailSet(process.env.RELEASE_EMAIL_TEST_ALLOWLIST).has(email)
    ) {
      return Response.json({ status: "test_recipient_not_allowed" }, { status: 403 });
    }
    if (!buildNotes || !isEmailConfigured())
      return Response.json({ status: "test_configuration_missing" }, { status: 409 });
    if ((await audienceFilters()).suppressed.has(emailFingerprint(email))) {
      return Response.json({ status: "suppressed" });
    }
    const message = renderRelease(buildNotes, body.language, body.audience);
    if (!message) return Response.json({ status: "no_audience_notes" }, { status: 409 });
    const id = digest(
      `test:${buildNotes.version}:${notesFingerprint(buildNotes)}:${body.audience}:${body.language}:${email}`,
    );
    const claim = await claimTestRecipient(mongoDb, buildNotes.version, id, email);
    if (claim !== "send") return Response.json({ status: claim }, { status: 409 });
    const outcome = await attemptDelivery(
      () =>
        sendReleaseEmail(
          email,
          {
            ...message,
            subject: `[Test] ${message.subject}`,
          },
          id,
        ),
      1,
    );
    await releaseCollections(mongoDb).recipients.updateOne(
      { _id: id, state: "sending" },
      { $set: outcome },
    );
    return Response.json({ status: outcome.state });
  } catch {
    console.error("Release email operator request could not complete", { mode: body.mode });
    return new Response(null, { status: 503 });
  }
}
