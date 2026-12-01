import { randomUUID } from "node:crypto";
import type { Db, ObjectId } from "mongodb";
import {
  customerAudiences,
  digest,
  notesFingerprint,
  renderRelease,
  versionOrder,
  type CustomerAudience,
  type ReleaseLanguage,
  type ReleaseNotes,
} from "./content.ts";
import { audienceDecision, emailFingerprint, type OwnerIdentity } from "./recipients.ts";
import { attemptDelivery } from "./delivery.ts";

type Message = NonNullable<ReturnType<typeof renderRelease>>;
type Edition = Record<ReleaseLanguage, Message | null>;
type Campaign = {
  _id: string;
  order: string;
  fingerprint: string;
  deploymentId: string;
  promotedAt: Date;
  audienceVersion?: 1;
  messages: Partial<Record<CustomerAudience, Edition>>;
  scanComplete?: boolean;
  scanCursor?: ObjectId;
  excluded?: number;
  eligibleRows?: number;
  sendsComplete?: boolean;
};
type Recipient = {
  _id: string;
  version: string;
  addressHash: string;
  userId?: ObjectId;
  blocked?: boolean;
  state: "queued" | "sending" | "retry" | "accepted" | "failed" | "skipped" | "uncertain";
  availableAt: Date;
  attempts: number;
  providerId?: string;
  messageFingerprint?: string;
  reason?: string;
};
type Promotion = { _id: string; eventId: string; promotedAt: Date; status: string };
type Filters = {
  excluded: ReadonlySet<string>;
  suppressed: ReadonlySet<string>;
  owner?: OwnerIdentity;
  privateEdition?: (version: string, language: ReleaseLanguage) => Message | null;
};

function audienceMessage(
  campaign: Campaign,
  decision: Extract<ReturnType<typeof audienceDecision>, { reason: "eligible" }>,
  filters: Filters,
) {
  if (campaign.audienceVersion !== 1) return null;
  return decision.audience === "owner"
    ? (filters.privateEdition?.(campaign._id, decision.language) ?? null)
    : (campaign.messages[decision.audience]?.[decision.language] ?? null);
}
type Send = (email: string, message: Message, id: string) => Promise<string>;

export function releaseCollections(db: Db) {
  return {
    campaigns: db.collection<Campaign>("releaseEmailCampaigns"),
    recipients: db.collection<Recipient>("releaseEmailRecipients"),
    events: db.collection<Promotion>("releaseEmailEvents"),
    controls: db.collection<{
      _id: string;
      expires?: Date;
      owner?: string;
      paused?: boolean;
      retryAt?: Date;
    }>("releaseEmailControls"),
    users: db.collection("user"),
  };
}

export async function releasePaused(db: Db) {
  return (await releaseCollections(db).controls.findOne({ _id: "sending" }))?.paused === true;
}

export async function setReleasePause(db: Db, paused: boolean) {
  await releaseCollections(db).controls.updateOne(
    { _id: "sending" },
    { $set: { paused } },
    { upsert: true },
  );
}

export async function throttled(db: Db) {
  return Boolean(
    await releaseCollections(db).controls.findOne({ _id: "sending", retryAt: { $gt: new Date() } }),
  );
}

export async function rememberPromotion(
  db: Db,
  deploymentId: string,
  eventId: string,
  promotedAt: Date,
) {
  const result = await releaseCollections(db).events.updateOne(
    { _id: deploymentId },
    { $setOnInsert: { eventId, promotedAt, status: "received" } },
    { upsert: true },
  );
  return result.upsertedCount === 1;
}

export async function withReleaseLock<T>(db: Db, run: () => Promise<T>) {
  const { controls } = releaseCollections(db);
  await controls.updateOne(
    { _id: "worker" },
    {
      $setOnInsert: { expires: new Date(0), owner: "" },
    },
    { upsert: true },
  );
  const owner = randomUUID();
  const now = new Date();
  const lease = await controls.updateOne(
    { _id: "worker", expires: { $lte: now } },
    {
      $set: { owner, expires: new Date(+now + 120_000) },
    },
  );
  if (!lease.matchedCount) return null;
  try {
    return await run();
  } finally {
    await controls.updateOne({ _id: "worker", owner }, { $set: { expires: new Date(0) } });
  }
}

// Only the leased worker calls this after verifying that the exact deployment serves production.
export async function admitRelease(
  db: Db,
  notes: ReleaseNotes | null,
  baseline: string,
  event: Promotion,
  invalidReason: string,
) {
  const { campaigns, recipients, events } = releaseCollections(db);
  let reason = invalidReason;
  if (notes) {
    const order = versionOrder(notes.version);
    const fingerprint = notesFingerprint(notes);
    const existing = await campaigns.findOne({ _id: notes.version });
    if (existing?._id && existing.deploymentId === event._id) reason = "queued";
    else if (
      existing ||
      order <= versionOrder(baseline) ||
      (await campaigns.findOne({ order: { $gte: order } }))
    ) {
      reason = "already_announced_or_older";
    } else if (await campaigns.findOne({ fingerprint })) {
      reason = "unchanged_notes";
    } else {
      await campaigns.createIndex({ fingerprint: 1 }, { unique: true });
      await recipients.createIndex({ version: 1, state: 1, availableAt: 1 });
      await campaigns.insertOne({
        _id: notes.version,
        order,
        fingerprint,
        deploymentId: event._id,
        promotedAt: event.promotedAt,
        audienceVersion: 1,
        messages: Object.fromEntries(
          customerAudiences.map((audience) => [
            audience,
            {
              en: renderRelease(notes, "en", audience),
              fr: renderRelease(notes, "fr", audience),
            },
          ]),
        ),
      });
      reason = "queued";
    }
  }
  await events.updateOne({ _id: event._id }, { $set: { status: reason } });
  return reason;
}

const projection = {
  email: 1,
  emailVerified: 1,
  role: 1,
  accountType: 1,
  platformRoles: 1,
  banned: 1,
  disabled: 1,
  deletedAt: 1,
  isTest: 1,
  isTestAccount: 1,
  testAccount: 1,
  releaseUpdates: 1,
  releaseLanguage: 1,
};

export async function prepareRecipients(
  db: Db,
  campaign: Campaign,
  filters: Filters,
  batchSize = 200,
) {
  const { users, recipients, campaigns } = releaseCollections(db);
  const batch = await users
    .find(
      {
        ...(campaign.scanCursor ? { _id: { $gt: campaign.scanCursor } } : {}),
        createdAt: { $lte: campaign.promotedAt },
      },
      { projection },
    )
    .sort({ _id: 1 })
    .limit(batchSize)
    .toArray();
  let eligibleRows = 0;
  let excluded = 0;
  const writes = [];
  for (const user of batch) {
    const decision = audienceDecision(user, filters.excluded, filters.suppressed, filters.owner);
    if (decision.reason === "eligible" && !audienceMessage(campaign, decision, filters)) {
      excluded++;
      continue;
    }
    if (decision.reason === "eligible") eligibleRows++;
    else excluded++;
    if (decision.reason !== "eligible" && decision.reason !== "opted_out") continue;
    const addressHash = emailFingerprint(decision.email);
    const _id = digest(`${campaign._id}:${addressHash}`);
    writes.push({
      updateOne: {
        filter: { _id },
        update: {
          $setOnInsert: {
            version: campaign._id,
            addressHash,
            state: "queued" as const,
            availableAt: new Date(0),
            attempts: 0,
          },
          ...(decision.reason === "eligible"
            ? { $min: { userId: user._id } }
            : { $set: { blocked: true } }),
        },
        upsert: true,
      },
    });
  }
  if (writes.length) await recipients.bulkWrite(writes);
  // Upserts can be repeated after a process interruption. Only advance counts with the cursor.
  const scanComplete = batch.length < batchSize;
  await campaigns.updateOne(
    { _id: campaign._id },
    {
      $set: { scanComplete, ...(batch.length ? { scanCursor: batch.at(-1)!._id } : {}) },
      $inc: { eligibleRows, excluded },
    },
  );
  return scanComplete;
}

const emailCollation = { locale: "en", strength: 2 } as const;

export async function dispatchRecipients(
  db: Db,
  campaign: Campaign,
  filters: Filters,
  send: Send,
  options: { limit?: number; deadline?: number; spacingMs?: number } = {},
) {
  const { recipients, users, controls } = releaseCollections(db);
  await recipients.updateMany(
    { version: campaign._id, state: "sending", availableAt: { $lte: new Date() } },
    {
      $set: { state: "uncertain", reason: "worker_interrupted" },
    },
  );
  for (
    let index = 0;
    index < (options.limit ?? 15) && Date.now() < (options.deadline ?? Infinity);
    index++
  ) {
    if (await releasePaused(db)) break;
    const now = new Date();
    const row = await recipients.findOneAndUpdate(
      {
        version: campaign._id,
        userId: { $exists: true },
        state: { $in: ["queued", "retry"] },
        availableAt: { $lte: now },
      },
      { $set: { state: "sending", availableAt: new Date(+now + 120_000) }, $inc: { attempts: 1 } },
      { sort: { availableAt: 1, _id: 1 }, returnDocument: "after" },
    );
    if (!row) break;
    const user =
      row.userId && !row.blocked ? await users.findOne({ _id: row.userId }, { projection }) : null;
    const decision =
      user && audienceDecision(user, filters.excluded, filters.suppressed, filters.owner);
    const message =
      decision && decision.reason === "eligible"
        ? audienceMessage(campaign, decision, filters)
        : null;
    const fingerprint = message ? digest(JSON.stringify(message)) : null;
    const optedOut =
      decision?.reason === "eligible" &&
      (await users.findOne(
        { email: decision.email, releaseUpdates: false },
        { collation: emailCollation, projection: { _id: 1 } },
      ));
    if (
      decision?.reason !== "eligible" ||
      emailFingerprint(decision.email) !== row.addressHash ||
      optedOut ||
      !message ||
      !fingerprint ||
      (row.messageFingerprint != null && row.messageFingerprint !== fingerprint)
    ) {
      await recipients.updateOne(
        { _id: row._id, state: "sending" },
        {
          $set: {
            state: "skipped",
            reason: decision?.reason === "suppressed" ? "suppressed" : "audience_changed",
          },
        },
      );
      continue;
    }
    // The provider idempotency key must never be reused for a different edition.
    const pinned = await recipients.updateOne(
      { _id: row._id, state: "sending" },
      { $set: { messageFingerprint: fingerprint } },
    );
    if (!pinned.matchedCount) continue;
    const outcome = await attemptDelivery(
      () => send(decision.email, message, row._id),
      row.attempts,
    );
    // An authenticated Resend event may have already reconciled this row.
    await recipients.updateOne({ _id: row._id, state: "sending" }, { $set: outcome });
    if (outcome.state === "retry") {
      await controls.updateOne(
        { _id: "sending" },
        { $max: { retryAt: outcome.availableAt } },
        { upsert: true },
      );
      break;
    }
    if (options.spacingMs) await new Promise((resolve) => setTimeout(resolve, options.spacingMs));
  }
}

export async function releaseCounts(db: Db, version: string) {
  const { recipients, campaigns } = releaseCollections(db);
  const campaign = await campaigns.findOne({ _id: version });
  const rows = await recipients
    .aggregate<{ _id: Recipient["state"]; count: number }>([
      { $match: { version, userId: { $exists: true } } },
      { $group: { _id: "$state", count: { $sum: 1 } } },
    ])
    .toArray();
  const counts = Object.fromEntries(rows.map(({ _id, count }) => [_id, count]));
  const unique = rows.reduce((sum, row) => sum + row.count, 0);
  return {
    queued: (counts.queued ?? 0) + (counts.retry ?? 0) + (counts.sending ?? 0),
    accepted: counts.accepted ?? 0,
    failed: counts.failed ?? 0,
    uncertain: counts.uncertain ?? 0,
    skipped:
      (campaign?.excluded ?? 0) +
      Math.max(0, (campaign?.eligibleRows ?? 0) - unique) +
      (counts.skipped ?? 0),
    audienceComplete: campaign?.scanComplete === true,
  };
}

export async function previewCounts(db: Db, filters: Filters, audience: CustomerAudience) {
  const { users } = releaseCollections(db);
  const eligible = new Set<string>();
  const blocked = new Set<string>();
  let scanned = 0;
  for await (const user of users.find({}, { projection })) {
    scanned++;
    const result = audienceDecision(user, filters.excluded, filters.suppressed, filters.owner);
    if (result.reason === "eligible" && result.audience === audience)
      eligible.add(emailFingerprint(result.email));
    if (result.reason === "opted_out") blocked.add(emailFingerprint(result.email));
  }
  for (const address of blocked) eligible.delete(address);
  return { scanned, eligible: eligible.size, skipped: scanned - eligible.size };
}

export async function reconcileDelivery(
  db: Db,
  deliveryId: string,
  addressHash: string,
  providerId: string,
  state: "accepted" | "skipped" | "failed",
) {
  const { recipients } = releaseCollections(db);
  const result = await recipients.updateOne(
    {
      _id: deliveryId,
      addressHash,
      state: { $in: ["sending", "uncertain", "retry", "accepted"] },
      $or: [{ providerId: { $exists: false } }, { providerId }],
    },
    {
      $set: { state, providerId, reason: `provider_webhook_${state}` },
    },
  );
  return result.matchedCount === 1;
}

export async function claimTestRecipient(db: Db, version: string, id: string, email: string) {
  const { recipients, users } = releaseCollections(db);
  if (await users.findOne({ email }, { collation: emailCollation, projection: { _id: 1 } })) {
    return "registered_address";
  }
  const result = await recipients.updateOne(
    { _id: id },
    {
      $setOnInsert: {
        version: `test-${version}`,
        addressHash: emailFingerprint(email),
        state: "sending",
        availableAt: new Date(),
        attempts: 1,
      },
    },
    { upsert: true },
  );
  return result.upsertedCount === 1 ? "send" : "already_attempted";
}
