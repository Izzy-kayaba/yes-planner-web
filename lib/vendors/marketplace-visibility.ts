import type { Document } from "mongodb";

// Check current account state at read time: verification takes effect without republishing.
// Seeded cards remain independent of signup. A generated card must have a verified owner.
export function visibleVendorStages(filter: Document = {}): Document[] {
  const now = new Date();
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
        pipeline: [
          { $project: { role: 1, accountType: 1, emailVerified: 1, banned: 1, createdAt: 1 } },
        ],
        as: "marketplaceOwners",
      },
    },
    {
      $set: {
        marketplaceOwnerId: { $toString: { $arrayElemAt: ["$marketplaceOwners._id", 0] } },
        marketplaceTrialEndsAt: {
          $add: [
            { $ifNull: [{ $arrayElemAt: ["$marketplaceOwners.createdAt", 0] }, now] },
            30 * 24 * 60 * 60 * 1000,
          ],
        },
      },
    },
    {
      $lookup: {
        from: "subscriptions",
        localField: "marketplaceOwnerId",
        foreignField: "userId",
        pipeline: [{ $project: { status: 1, cancelAt: 1, pastDueAt: 1, updatedAt: 1, nextBillingDate: 1 } }],
        as: "marketplaceSubscriptions",
      },
    },
    {
      $set: {
        marketplaceSubscription: { $arrayElemAt: ["$marketplaceSubscriptions", 0] },
      },
    },
    {
      $match: {
        $or: [
          { seeded: true },
          {
            $and: [
              {
                $or: [
                  { "marketplaceOwners.role": { $in: ["Vendor", "Planner", "Venue"] } },
                  { "marketplaceOwners.accountType": { $in: ["Vendor", "Venue"] } },
                ],
              },
              { "marketplaceOwners.emailVerified": true },
              { "marketplaceOwners.banned": { $ne: true } },
              {
                $or: [
                  {
                    $expr: {
                      $and: [
                        { $eq: ["$marketplaceSubscription.status", "active"] },
                        {
                          $or: [
                            { $eq: [{ $ifNull: ["$marketplaceSubscription.nextBillingDate", null] }, null] },
                            { $gt: ["$marketplaceSubscription.nextBillingDate", now] },
                          ],
                        },
                      ],
                    },
                  },
                  {
                    $expr: {
                      $and: [
                        { $eq: ["$marketplaceSubscription.status", "active"] },
                        { $lte: ["$marketplaceSubscription.nextBillingDate", now] },
                        {
                          $gt: [
                            { $add: ["$marketplaceSubscription.nextBillingDate", 7 * 24 * 60 * 60 * 1000] },
                            now,
                          ],
                        },
                      ],
                    },
                  },
                  {
                    $expr: {
                      $and: [
                        { $eq: ["$marketplaceSubscription.status", "cancelled"] },
                        { $gt: ["$marketplaceSubscription.cancelAt", now] },
                      ],
                    },
                  },
                  {
                    $expr: {
                      $and: [
                        { $eq: ["$marketplaceSubscription.status", "past_due"] },
                        {
                          $gt: [
                            {
                              $add: [
                                { $ifNull: ["$marketplaceSubscription.pastDueAt", "$marketplaceSubscription.updatedAt"] },
                                7 * 24 * 60 * 60 * 1000,
                              ],
                            },
                            now,
                          ],
                        },
                      ],
                    },
                  },
                  { $expr: { $gt: ["$marketplaceTrialEndsAt", now] } },
                ],
              },
            ],
          },
          {
            $and: [
              { accountGenerated: { $ne: true } },
              { "marketplaceOwners.role": { $nin: ["Vendor", "Planner", "Venue"] } },
              { "marketplaceOwners.accountType": { $nin: ["Vendor", "Venue"] } },
            ],
          },
        ],
      },
    },
    {
      $unset: [
        "marketplaceOwnerKeys",
        "marketplaceOwners",
        "marketplaceOwnerId",
        "marketplaceTrialEndsAt",
        "marketplaceSubscriptions",
        "marketplaceSubscription",
      ],
    },
  ];
}
