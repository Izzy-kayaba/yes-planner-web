import type { Document } from "mongodb";

// Check current account state at read time: verification takes effect without republishing.
// Seeded cards remain independent of signup. A generated card must have a verified owner.
export function visibleVendorStages(filter: Document = {}): Document[] {
  return [
    { $match: { ...filter, published: true } },
    {
      $set: {
        // Profiles store owner IDs as strings; matching both types also covers Mongo ObjectId accounts.
        marketplaceOwnerKeys: [
          "$ownerUserId",
          { $convert: { input: "$ownerUserId", to: "objectId", onError: null, onNull: null } },
        ],
      },
    },
    {
      $lookup: {
        from: "user",
        localField: "marketplaceOwnerKeys",
        foreignField: "_id",
        pipeline: [{ $project: { role: 1, accountType: 1, emailVerified: 1 } }],
        as: "marketplaceOwners",
      },
    },
    {
      $match: {
        $or: [
          { seeded: true },
          { "marketplaceOwners.emailVerified": true },
          {
            accountGenerated: { $ne: true },
            "marketplaceOwners.role": { $nin: ["Vendor", "Planner"] },
            "marketplaceOwners.accountType": { $ne: "Vendor" },
          },
        ],
      },
    },
    { $unset: ["marketplaceOwnerKeys", "marketplaceOwners"] },
  ];
}
