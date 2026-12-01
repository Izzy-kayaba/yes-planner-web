import releaseFile from "../../release-notes.json" with { type: "json" };
import packageFile from "../../package.json" with { type: "json" };
import { isEmailConfigured, sendReleaseEmail } from "../email.ts";
import {
  inspectNotes,
  readPrivateNotes,
  renderCopy,
  versionOrder,
  versionPattern,
} from "./content.ts";
import { emailSet, providerSuppressions, releaseOwnerIdentity } from "./recipients.ts";
import {
  activationTime,
  productionRuntime,
  resendSigningKey,
  verifyLiveDeployment,
} from "./triggers.ts";
import {
  admitRelease,
  dispatchRecipients,
  prepareRecipients,
  releaseCollections,
  releaseCounts,
  releasePaused,
  throttled,
  withReleaseLock,
} from "./store.ts";
import type { Db } from "mongodb";

export const buildRelease = inspectNotes(releaseFile, packageFile.version);
export const buildNotes = buildRelease.notes;

export async function audienceFilters() {
  const key = process.env.RELEASE_EMAIL_SUPPRESSION_API_KEY || process.env.RESEND_API_KEY;
  if (!key) throw new Error("suppression_configuration_missing");
  return {
    excluded: emailSet(process.env.RELEASE_EMAIL_EXCLUDED_ADDRESSES),
    suppressed: await providerSuppressions(key),
    owner: releaseOwnerIdentity(
      process.env.RELEASE_EMAIL_OWNER_USER_ID,
      process.env.RELEASE_EMAIL_OWNER_ADDRESS,
    ),
    privateEdition(version: string, language: "en" | "fr") {
      const privateNotes = readPrivateNotes(process.env.RELEASE_EMAIL_OWNER_NOTES_JSON, version);
      return privateNotes ? renderCopy(privateNotes, language) : null;
    },
  };
}

export async function runReleaseWorker(
  db: Db,
  notes = buildNotes,
  spacingMs = 650,
  version = notes?.version ?? packageFile.version,
) {
  if (!productionRuntime() || process.env.RELEASE_EMAILS_ENABLED !== "true")
    return { status: "disabled" };
  const startAt = activationTime();
  const baseline = process.env.RELEASE_EMAIL_BASELINE_VERSION ?? "";
  if (!Number.isFinite(startAt) || !versionPattern.test(baseline))
    return { status: "activation_missing" };
  return (
    (await withReleaseLock(db, async () => {
      const deadline = Date.now() + 45_000;
      const deploymentId = process.env.VERCEL_DEPLOYMENT_ID!;
      const { events, campaigns } = releaseCollections(db);
      if (await releasePaused(db)) return { status: "paused" };
      const event = await events.findOne({ _id: deploymentId });
      const promotionPending = event && ["received", "not_live"].includes(event.status);
      const pendingSends = await campaigns.findOne(
        { sendsComplete: { $ne: true }, audienceVersion: 1 },
        { projection: { _id: 1 } },
      );
      if (!promotionPending && !pendingSends && event?.status !== "queued") {
        return { status: event?.status ?? "no_promotion" };
      }
      const live = await verifyLiveDeployment(deploymentId, startAt);
      if (live !== "live") {
        if (event && event.status !== "queued")
          await events.updateOne({ _id: deploymentId }, { $set: { status: live } });
        return { status: live };
      }
      if (promotionPending) {
        const status =
          +event.promotedAt > startAt
            ? await admitRelease(
                db,
                notes,
                baseline,
                event,
                buildRelease.notes ? "missing_notes" : buildRelease.reason,
              )
            : "before_activation";
        if (status === "before_activation")
          await events.updateOne({ _id: deploymentId }, { $set: { status } });
        if (status !== "queued" && !pendingSends) return { status };
      }
      const latest = await campaigns.findOne({}, { sort: { order: -1 }, projection: { _id: 1 } });
      if (!latest || !versionPattern.test(version)) return { status: "no_campaign" };
      if (versionOrder(version) < versionOrder(latest._id)) return { status: "older_live_version" };
      const campaign = await campaigns.findOne(
        { sendsComplete: { $ne: true }, audienceVersion: 1 },
        { sort: { order: 1 } },
      );
      if (!campaign)
        return {
          status: "processed",
          version: latest._id,
          ...(await releaseCounts(db, latest._id)),
        };
      if (!campaign.scanComplete) {
        await prepareRecipients(db, campaign, await audienceFilters());
        return {
          status: "preparing",
          version: campaign._id,
          ...(await releaseCounts(db, campaign._id)),
        };
      }
      if (
        !isEmailConfigured() ||
        !resendSigningKey(process.env.RELEASE_EMAIL_RESEND_WEBHOOK_SECRET)
      ) {
        return { status: "resend_configuration_missing" };
      }
      const { recipients } = releaseCollections(db);
      const due = await recipients.findOne(
        {
          version: campaign._id,
          userId: { $exists: true },
          state: { $in: ["queued", "retry", "sending"] },
          availableAt: { $lte: new Date() },
        },
        { projection: { _id: 1 } },
      );
      if (due) {
        if (await throttled(db)) return { status: "rate_limited", version: campaign._id };
        await dispatchRecipients(db, campaign, await audienceFilters(), sendReleaseEmail, {
          deadline,
          limit: 15,
          spacingMs,
        });
      }
      const counts = await releaseCounts(db, campaign._id);
      if (!counts.queued)
        await campaigns.updateOne({ _id: campaign._id }, { $set: { sendsComplete: true } });
      return { status: "processed", version: campaign._id, ...counts };
    })) ?? { status: "worker_busy" }
  );
}
