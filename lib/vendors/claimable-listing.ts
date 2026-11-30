import type { ObjectId } from "mongodb";

// All discovery, submission and approval must agree that a retired ID is not claimable.
export function claimableListingFilter(id?: ObjectId) {
  return {
    ...(id ? { _id: id } : {}),
    seeded: true,
    published: true,
    claimed: { $ne: true },
    duplicateOf: { $exists: false },
    $or: [{ ownerUserId: { $exists: false } }, { ownerUserId: null }, { ownerUserId: "" }],
  };
}
