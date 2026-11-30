import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
import { visibleVendorStages } from "../../lib/vendors/marketplace-visibility.ts";

const uri = process.env.VENDOR_VISIBILITY_TEST_MONGO;

test(
  "marketplace visibility follows verification without changing the vendor listing",
  {
    skip: !uri && "Set VENDOR_VISIBILITY_TEST_MONGO to a disposable local Mongo instance",
  },
  async () => {
    assert.match(uri, /^mongodb:\/\/(localhost|127\.0\.0\.1):\d+\/$/);
    const client = new MongoClient(uri);
    const db = client.db(`yes_vendor_visibility_${randomUUID().replaceAll("-", "")}`);
    try {
      const users = db.collection("user");
      const profiles = db.collection("vendorProfiles");
      const owner = new ObjectId();
      const hiddenOwner = new ObjectId();
      const venue = new ObjectId();
      const a = new ObjectId(),
        b = new ObjectId(),
        c = new ObjectId(),
        d = new ObjectId(),
        e = new ObjectId(),
        f = new ObjectId();
      await users.insertMany([
        { _id: owner, role: "Vendor", emailVerified: false },
        { _id: hiddenOwner, accountType: "Vendor" },
        { _id: venue, role: "Venue", emailVerified: false },
      ]);
      await profiles.insertMany([
        {
          _id: a,
          ownerUserId: String(owner),
          accountGenerated: true,
          published: true,
          businessName: "Studio",
        },
        { _id: b, ownerUserId: String(hiddenOwner), published: true, claimed: true },
        { _id: c, seeded: true, published: true },
        { _id: d, ownerUserId: String(venue), published: true },
        { _id: e, ownerUserId: String(new ObjectId()), accountGenerated: true, published: true },
        { _id: f, ownerUserId: String(owner), published: false, seeded: true },
      ]);
      const list = (filter = {}) => profiles.aggregate(visibleVendorStages(filter)).toArray();
      assert.deepEqual(
        (await list()).map(({ _id }) => String(_id)).sort(),
        [String(c), String(d)].sort(),
      );
      assert.deepEqual(await list({ _id: a }), []);
      assert.deepEqual(await list({ ownerUserId: String(owner) }), []);
      await users.updateOne({ _id: owner }, { $set: { emailVerified: true } });
      const [visible] = await list({ _id: a });
      assert.equal(String(visible._id), String(a));
      assert.equal(visible.marketplaceOwners, undefined);
      await profiles.updateOne(
        { _id: a },
        { $set: { services: ["Photography"], bio: "Onboarding complete" } },
      );
      assert.equal((await list({ ownerUserId: String(owner) }))[0].bio, "Onboarding complete");
      assert.equal(
        await profiles.countDocuments({ ownerUserId: String(owner), published: true }),
        1,
      );
      await users.updateOne({ _id: owner }, { $set: { emailVerified: false } });
      assert.deepEqual(await list({ _id: a }), []);
    } finally {
      try {
        await db.dropDatabase();
      } finally {
        await client.close();
      }
    }
  },
);
