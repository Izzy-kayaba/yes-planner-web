import assert from "node:assert/strict";
import test from "node:test";
import { ObjectId } from "mongodb";
import { claimableListingFilter } from "../../lib/vendors/claimable-listing.ts";

test("claim discovery cannot include retired, unpublished, claimed or owner-linked listings", () => {
  const filter = claimableListingFilter();
  assert.equal(filter.seeded, true);
  assert.equal(filter.published, true);
  assert.deepEqual(filter.duplicateOf, { $exists: false });
  assert.deepEqual(filter.claimed, { $ne: true });
  assert.deepEqual(filter.$or, [
    { ownerUserId: { $exists: false } },
    { ownerUserId: null },
    { ownerUserId: "" },
  ]);
});

test("an exact-ID claim uses all the same retirement and ownership checks", () => {
  const id = new ObjectId();
  assert.deepEqual(claimableListingFilter(id), { _id: id, ...claimableListingFilter() });
});
