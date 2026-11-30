import "server-only";
import type { ClientSession } from "mongodb";
import { mongoDb } from "@/lib/mongodb";

export async function loadUserBusinesses(
  users: Record<string, unknown>[],
  session?: ClientSession,
) {
  const accountIds = new Map<string, string>();
  for (const user of users) {
    const canonical = String(user._id);
    accountIds.set(canonical, canonical);
    if (typeof user.id === "string" && user.id) accountIds.set(user.id, canonical);
  }
  const rows = accountIds.size
    ? await mongoDb
        .collection("vendorProfiles")
        .find(
          { ownerUserId: { $in: [...accountIds.keys()] }, duplicateOf: { $exists: false } },
          { projection: { ownerUserId: 1, businessName: 1, published: 1 }, session },
        )
        .toArray()
    : [];
  const result = new Map<string, Array<{ id: string; name: string; published: boolean }>>();
  for (const row of rows) {
    const key = accountIds.get(String(row.ownerUserId));
    if (!key) continue;
    const list = result.get(key) ?? [];
    list.push({
      id: String(row._id),
      name: String(row.businessName ?? "Business"),
      published: row.published === true,
    });
    result.set(key, list);
  }
  return result;
}
