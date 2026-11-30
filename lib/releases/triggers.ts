import { createHmac, timingSafeEqual } from "node:crypto";
import { productionOrigin } from "./content.ts";

export const deploymentIdPattern = /^dpl_[A-Za-z0-9]{4,80}$/;
const eventMaxAge = 7 * 24 * 60 * 60 * 1000;

export function sameSecret(value: string | null, expected: string | undefined) {
  if (!value || !expected) return false;
  const left = Buffer.from(value);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function productionRuntime(env = process.env) {
  return (
    env.VERCEL === "1" &&
    env.VERCEL_ENV === "production" &&
    (!env.VERCEL_TARGET_ENV || env.VERCEL_TARGET_ENV === "production") &&
    Boolean(
      env.RELEASE_EMAIL_VERCEL_PROJECT_ID &&
      env.VERCEL_PROJECT_ID === env.RELEASE_EMAIL_VERCEL_PROJECT_ID &&
      deploymentIdPattern.test(env.VERCEL_DEPLOYMENT_ID ?? ""),
    )
  );
}

export function activationTime(value = process.env.RELEASE_EMAILS_START_AT) {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return NaN;
  return Date.parse(value);
}

export async function rawWebhookBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(parts).toString("utf8");
    size += value.length;
    if (size > 64 * 1024) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
}

function parse(raw: string) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function promotionEvent(
  raw: string,
  signature: string | null,
  secret: string | undefined,
  projectId: string,
  teamId: string | undefined,
  startAt: number,
  now = Date.now(),
) {
  if (!secret || !sameSecret(signature, createHmac("sha1", secret).update(raw).digest("hex"))) {
    return { status: "unauthorized" } as const;
  }
  const event = parse(raw);
  if (event?.type !== "deployment.promoted") return { status: "ignored_event" } as const;
  const payload = event.payload;
  const deployment = payload?.deployment;
  if (
    payload?.project?.id !== projectId ||
    (teamId && payload?.team?.id !== teamId) ||
    [payload?.target, deployment?.target].some(
      (target) => target !== undefined && target !== "production",
    ) ||
    typeof deployment?.id !== "string" ||
    !deploymentIdPattern.test(deployment.id) ||
    typeof event.id !== "string" ||
    !/^[\w-]{1,120}$/.test(event.id)
  ) {
    return { status: "ignored_deployment" } as const;
  }
  const promotedAt =
    typeof event.createdAt === "string" ? Date.parse(event.createdAt) : event.createdAt;
  if (
    !Number.isFinite(startAt) ||
    !Number.isSafeInteger(promotedAt) ||
    promotedAt <= startAt ||
    promotedAt < now - eventMaxAge ||
    promotedAt > now + 60_000
  ) {
    return { status: "outside_release_window" } as const;
  }
  return {
    status: "candidate",
    deploymentId: deployment.id as string,
    eventId: event.id as string,
    promotedAt: new Date(promotedAt),
  } as const;
}

async function vercelGet(path: string, env: NodeJS.ProcessEnv, transport: typeof fetch) {
  if (!env.RELEASE_EMAIL_VERCEL_API_TOKEN) throw new Error("vercel_configuration_missing");
  const url = new URL(path, "https://api.vercel.com");
  if (env.RELEASE_EMAIL_VERCEL_TEAM_ID)
    url.searchParams.set("teamId", env.RELEASE_EMAIL_VERCEL_TEAM_ID);
  const response = await transport(url, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
    headers: { Authorization: `Bearer ${env.RELEASE_EMAIL_VERCEL_API_TOKEN}` },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("vercel_lookup_failed");
  return response.json();
}

export async function verifyLiveDeployment(
  deploymentId: string,
  startAt: number,
  env = process.env,
  transport = fetch,
) {
  if (!productionRuntime(env) || deploymentId !== env.VERCEL_DEPLOYMENT_ID) return "not_live";
  const host = new URL(productionOrigin).host;
  const projectId = env.RELEASE_EMAIL_VERCEL_PROJECT_ID;
  const alias = await vercelGet(`/v4/aliases/${host}`, env, transport);
  if (
    alias?.alias !== host ||
    alias?.projectId !== projectId ||
    alias?.deploymentId !== deploymentId ||
    alias.redirect
  )
    return "not_live";
  const deployment = await vercelGet(`/v13/deployments/${deploymentId}`, env, transport);
  if (
    deployment?.id !== deploymentId ||
    deployment?.target !== "production" ||
    deployment?.readyState !== "READY"
  )
    return "not_production_ready";
  if (
    !Number.isFinite(startAt) ||
    !Number.isSafeInteger(deployment.createdAt) ||
    deployment.createdAt <= startAt
  )
    return "before_activation";
  if (!env.CRON_SECRET) throw new Error("probe_configuration_missing");
  const probe = await transport(`${productionOrigin}/api/v1/release-emails/identity`, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
    headers: { Authorization: `Bearer ${env.CRON_SECRET}` },
  });
  if (!probe.ok) return "not_live";
  const identity = await probe.json();
  return identity?.deploymentId === deploymentId && identity?.projectId === projectId
    ? "live"
    : "not_live";
}

export function resendEvent(
  raw: string,
  headers: Headers,
  secret: string | undefined,
  now = Date.now(),
) {
  const id = headers.get("svix-id");
  const timestamp = headers.get("svix-timestamp") ?? "";
  const key = resendSigningKey(secret);
  if (
    !key ||
    !id ||
    !/^\d{10}$/.test(timestamp) ||
    Math.abs(now - Number(timestamp) * 1000) > 300_000
  )
    return null;
  const signature =
    "v1," + createHmac("sha256", key).update(`${id}.${timestamp}.${raw}`).digest("base64");
  if (
    !headers
      .get("svix-signature")
      ?.split(" ")
      .some((value) => sameSecret(value, signature))
  )
    return null;
  return parse(raw) ?? {};
}

export function resendSigningKey(secret: string | undefined) {
  if (!secret?.startsWith("whsec_")) return null;
  const key = Buffer.from(secret.slice(6), "base64");
  return key.length >= 16 ? key : null;
}
