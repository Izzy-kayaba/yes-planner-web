import { createHash } from "node:crypto";

const clean = (value) =>
  String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/gu, " ")
    .toLowerCase();
const locationFingerprint = (row) => [row.businessName, row.serviceArea].map(clean).join("|");
export const fingerprint = (row) => [clean(row.countryCode), locationFingerprint(row)].join("|");
export function seedKey(row) {
  if (row.seedKey !== undefined) {
    if (
      typeof row.seedKey !== "string" ||
      !/^vendor:[a-z0-9][a-z0-9:-]{0,100}$/.test(row.seedKey)
    ) {
      throw new Error("Invalid vendor seed key");
    }
    return row.seedKey;
  }
  if (![row.countryCode, row.businessName, row.serviceArea].every(clean)) {
    throw new Error("Seed identity requires country, name and service area.");
  }
  return "vendor:" + createHash("sha256").update(fingerprint(row)).digest("hex");
}
export function chooseSeedTarget(row, key, profiles) {
  const candidates = profiles.filter(
    (profile) =>
      profile.seedKey === key ||
      (!profile.duplicateOf &&
        (fingerprint(profile) === fingerprint(row) ||
          (!clean(profile.countryCode) &&
            locationFingerprint(profile) === locationFingerprint(row)))),
  );
  if (candidates.length < 1) return { action: "insert" };
  if (candidates.length > 1) return { action: "hold" };
  const profile = candidates[0];
  if (
    profile.seeded !== true ||
    profile.claimed === true ||
    profile.published !== true ||
    profile.duplicateOf ||
    ![undefined, null, ""].includes(profile.ownerUserId) ||
    (profile.seedKey && profile.seedKey !== key)
  ) {
    return { action: "hold" };
  }
  return { action: "update", profile };
}
