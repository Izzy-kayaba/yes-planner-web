import assert from "node:assert/strict";
import test from "node:test";
import { chooseSeedTarget, seedKey } from "../../scripts/vendor-seed-identity.mjs";
const v = { businessName: "Example Venue", serviceArea: "Benoni, Gauteng", countryCode: "ZA" };
const matching = (patch = {}) => ({
  ...v,
  _id: "original-id",
  seeded: true,
  published: true,
  ...patch,
});

test("changing the source URL updates the same legacy record and remains idempotent", () => {
  const before = { ...v, source: { url: "https://example.com/" } };
  const after = { ...v, source: { url: "https://example.com/weddings/" } };
  const key = seedKey(before);
  assert.equal(seedKey(after), key);
  const legacy = matching({ source: before.source });
  assert.equal(chooseSeedTarget(after, key, [legacy]).profile._id, "original-id");
  const reloaded = matching({ seedKey: key, source: after.source });
  assert.equal(chooseSeedTarget(after, key, [reloaded]).profile._id, "original-id");
});
test("holds collisions and owned, claimed or unpublished records", () => {
  const key = seedKey(v);
  assert.equal(
    chooseSeedTarget(v, key, [matching(), matching({ _id: "duplicate" })]).action,
    "hold",
  );
  for (const fields of [
    { ownerUserId: "vendor-user" },
    { published: false },
    { claimed: true },
    { seeded: false },
  ]) {
    assert.equal(chooseSeedTarget(v, key, [matching(fields)]).action, "hold");
  }
});
test("ignores the known retired row without reviving it or choosing it over canonical", () => {
  const key = seedKey(v);
  const canonical = matching({ seedKey: key });
  const retired = matching({ _id: "retired-id", duplicateOf: canonical._id, published: false });
  assert.equal(chooseSeedTarget(v, key, [canonical, retired]).profile._id, canonical._id);
  assert.equal(chooseSeedTarget(v, key, [{ ...retired, seedKey: key }]).action, "hold");
});
test("same business name in different locations gets a separate identity; explicit keys survive renames", () => {
  assert.notEqual(seedKey(v), seedKey({ ...v, serviceArea: "Cape Town" }));
  assert.equal(
    seedKey({ ...v, seedKey: "vendor:za:example" }),
    seedKey({ ...v, businessName: "New Name", seedKey: "vendor:za:example" }),
  );
});

test("adopts an original seed with no country instead of recreating an October duplicate", () => {
  const key = seedKey(v);
  const original = matching({ countryCode: undefined });
  assert.equal(chooseSeedTarget(v, key, [original]).profile._id, original._id);
  assert.equal(
    chooseSeedTarget(v, key, [original, matching({ _id: "other", countryCode: "" })]).action,
    "hold",
  );
});
