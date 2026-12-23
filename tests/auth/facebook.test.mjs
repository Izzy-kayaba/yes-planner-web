import assert from "node:assert/strict";
import test from "node:test";
import { isSyntheticFacebookEmail, mapFacebookProfile } from "../../lib/auth/facebook.ts";

test("maps a Facebook profile with an unverified email safely", () => {
  assert.deepEqual(mapFacebookProfile({ id: "123", name: "Alex", email: "Alex@Example.com" }), {
    id: "123",
    name: "Alex",
    email: "alex@example.com",
    emailVerified: false,
  });
});

test("rejects a Facebook profile without a real email address", () => {
  assert.equal(mapFacebookProfile({ id: "123", name: "Alex" }), null);
  assert.equal(isSyntheticFacebookEmail("123@facebook.yesplanner.invalid"), true);
});

test("marks a returned Facebook email verified only when the provider confirms it", () => {
  assert.deepEqual(mapFacebookProfile({ id: "123", email: "Alex@Example.com", email_verified: true }), {
    id: "123",
    name: "Facebook user 123",
    email: "alex@example.com",
    emailVerified: true,
  });
});

test("rejects a Facebook response without an id", () => {
  assert.equal(mapFacebookProfile({ name: "Alex" }), null);
});
