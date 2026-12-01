import { ObjectId, MongoClient } from "mongodb";
import { parseScriptArguments, databaseEnvironment } from "./environment.mjs";
import { seedKey } from "./vendor-seed-identity.mjs";

const entries = [
  [
    "Cradle Moon Lakeside Game Lodge",
    "6ac34a86c123730d0187354a",
    "6acdea2747673bd39dd3379a",
    "https://cradlemoon.co.za",
    "https://cradlemoon.co.za/weddings/",
  ],
  [
    "Forest Walk Venue",
    "6ac34a86c123730d0187353d",
    "6acdea2747673bd39dd33797",
    "https://www.forestwalkvenue.co.za",
    "https://theforestwalkvenue.com/wedding-page/",
  ],
  [
    "Making Memories Wedding Planners",
    "6ac34a86c123730d01873533",
    "6acdea2747673bd39dd33796",
    "https://makinmemories.co.za/",
    "https://makinmemories.co.za/cp/35916/wedding-packages",
  ],
  [
    "Rosemary Hill",
    "6ac34a86c123730d01873552",
    "6acdea2747673bd39dd3379b",
    "https://www.rosemaryhill.co.za",
    "https://rosemaryhill.co.za/HostedDocuments/Wedding/RH_Weddings_Halaal_2026_7_Web.pdf",
  ],
  [
    "Thaba Eco Hotel",
    "6ac34a86c123730d01873548",
    "6acdea2747673bd39dd33799",
    "https://www.thabaecohotel.co.za",
    "https://www.thabahotel.co.za/weddings/weddings-info/",
  ],
  [
    "The Lakeside",
    "6ac34a86c123730d01873540",
    "6acdea2747673bd39dd33798",
    "https://www.thelakeside.co.za",
    "https://www.thelakeside.co.za/weekday-weddings",
  ],
];
const { environment, positional } = parseScriptArguments(process.argv.slice(2));
const apply = positional.includes("--apply");
if (
  environment !== "production" ||
  positional.some((arg) => !["--apply", "--claim-guard-deployed"].includes(arg)) ||
  (apply && !positional.includes("--claim-guard-deployed"))
) {
  throw new Error(
    "Requires --env production. Apply also requires --apply --claim-guard-deployed after deployment is verified.",
  );
}
const { uri, databaseName } = databaseEnvironment(environment);
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 7000, connectTimeoutMS: 5000 });
const db = client.db(databaseName);
const profiles = db.collection("vendorProfiles");
const claims = db.collection("vendorClaims");
const backups = db.collection("vendorDedupBackups");
const job = "2026-10-seed-url-duplicates";
const norm = (s) =>
  String(s ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/gu, " ")
    .toLowerCase();
const owns = (row) => ![undefined, null, ""].includes(row.ownerUserId);
const liveSeed = (row) =>
  row.seeded === true &&
  !owns(row) &&
  row.claimed !== true &&
  row.published === true &&
  !row.duplicateOf;

async function pair([name, older, newer, firstURL, secondURL], all, session) {
  const ids = [new ObjectId(older), new ObjectId(newer)];
  const options = { session };
  const docs = await profiles.find({ _id: { $in: ids } }, options).toArray();
  const [old, fresh] = ids.map((id) => docs.find((row) => row._id.equals(id)));
  const result = (state, reason) => ({ name, state, reason, older, newer });
  if (
    old &&
    fresh &&
    String(fresh.duplicateOf) === older &&
    fresh.published === false &&
    old.published === true
  ) {
    return result("already retired", "Verified retired ID and canonical record");
  }
  if (
    !old ||
    !fresh ||
    !docs.every((r) => liveSeed(r) && r.businessName === name) ||
    norm(old.serviceArea) !== norm(fresh.serviceArea) ||
    (old.countryCode && old.countryCode !== fresh.countryCode) ||
    old.source?.url !== firstURL ||
    fresh.source?.url !== secondURL
  ) {
    return result(
      "hold",
      "Stored ownership, publication, location or source differs from the audited pair",
    );
  }
  const others = all.filter((r) => ![older, newer].includes(String(r._id)));
  if (others.some((r) => norm(r.businessName) === norm(name) && !r.duplicateOf)) {
    return result("hold", "Another listing with the same business name needs review");
  }
  const refs = await claims.find({ profileId: { $in: [older, newer, ...ids] } }, options).toArray();
  if (
    refs.some((c) => String(c.profileId) === newer || ["Pending", "Approved"].includes(c.status))
  ) {
    return result("hold", "Claim history or activity makes retiring the newer ID unsafe");
  }
  const key = seedKey({ ...fresh, seedKey: old.seedKey ?? fresh.seedKey });
  if (
    others.some((r) => r.seedKey === key) ||
    (fresh.seedKey && old.seedKey && fresh.seedKey !== old.seedKey)
  ) {
    return result("hold", "Seed identity is already associated with another record");
  }
  if (!session)
    return result("ready", "Keep older ID; retain newer source and fill gaps; retire newer ID");
  const now = new Date();
  await backups.insertOne({ _id: job + ":" + newer, at: now, old, fresh }, options);
  const selector = (row) => ({
    _id: row._id,
    seeded: true,
    published: true,
    claimed: { $ne: true },
    ownerUserId: row.ownerUserId ?? null,
    duplicateOf: { $exists: false },
  });
  const retired = await profiles.updateOne(
    selector(fresh),
    {
      $set: { published: false, duplicateOf: old._id, retiredAt: now, updatedAt: now },
      $unset: { seedKey: "" },
    },
    options,
  );
  const contents = {
    seedKey: key,
    source: fresh.source,
    countryCode: fresh.countryCode,
    updatedAt: now,
  };
  for (const field of [
    "bio",
    "website",
    "instagramHandle",
    "startingPriceMinor",
    "startingPriceMinMinor",
    "startingPriceMaxMinor",
    "startingPriceRangeKey",
    "profileImage",
    "logoSourceUrl",
  ]) {
    if ((old[field] == null || old[field] === "") && fresh[field] != null && fresh[field] !== "")
      contents[field] = fresh[field];
  }
  if (!old.portfolioImages?.length && fresh.portfolioImages?.length)
    contents.portfolioImages = fresh.portfolioImages;
  const kept = await profiles.updateOne(
    selector(old),
    { $set: contents, $addToSet: { seedSourceUrls: { $each: [firstURL, secondURL] } } },
    options,
  );
  if (kept.matchedCount !== 1 || retired.matchedCount !== 1)
    throw new Error("Concurrent listing update; transaction aborted.");
  return result(
    "retired",
    "Updated canonical and retired duplicate atomically; original records backed up",
  );
}

const watchdog = setTimeout(
  () => {
    console.error(
      "Production database did not return in time; inspect server state before any retry.",
    );
    process.exit(2);
  },
  apply ? 90000 : 20000,
);
try {
  await client.connect();
  if (apply) {
    // Prepare before transactions; neither operation changes existing listing records.
    if (!(await db.listCollections({ name: "vendorDedupBackups" }).hasNext()))
      await db.createCollection("vendorDedupBackups");
    await profiles.createIndex(
      { seedKey: 1 },
      {
        name: "vendor_profile_seed_key",
        unique: true,
        partialFilterExpression: { seedKey: { $type: "string" } },
      },
    );
  }
  for (const entry of entries) {
    const inspect = async (session) => {
      const all = await profiles
        .find(
          {},
          {
            projection: { businessName: 1, seedKey: 1, duplicateOf: 1 },
            session,
          },
        )
        .toArray();
      return pair(entry, all, session);
    };
    const outcome = apply
      ? await client.withSession((s) => s.withTransaction(() => inspect(s)))
      : await inspect();
    console.log(JSON.stringify(outcome));
  }
} finally {
  clearTimeout(watchdog);
  await client.close();
}
