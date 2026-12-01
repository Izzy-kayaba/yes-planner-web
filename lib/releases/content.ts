import { createHash } from "node:crypto";
import { z } from "zod";

export const productionOrigin = "https://www.yes-planner.com";
export const versionPattern = /^(0|[1-9][0-9]{0,5})\.(0|[1-9][0-9]{0,5})\.(0|[1-9][0-9]{0,5})$/;
const groups = ["feature", "improvement", "fix"] as const;
const line = z
  .string()
  .trim()
  .min(8)
  .max(240)
  .regex(/^[^<>\r\n]+$/);
export const customerAudiences = ["couple", "vendor", "venue"] as const;
export type CustomerAudience = (typeof customerAudiences)[number];
const copyEntry = z.object({ type: z.enum(groups), change: line, benefit: line }).strict();
const entry = copyEntry.extend({
  audiences: z
    .array(z.enum(customerAudiences))
    .min(1)
    .max(3)
    .refine((items) => new Set(items).size === items.length),
});
const entries = z.array(entry).min(1).max(12);
const manifest = z
  .object({
    version: z.string().regex(versionPattern),
    en: entries,
    fr: entries.optional(),
  })
  .strict();

export type ReleaseNotes = z.infer<typeof manifest>;
export type ReleaseLanguage = "en" | "fr";

export function versionOrder(version: string) {
  return version
    .split(".")
    .map((part) => part.padStart(6, "0"))
    .join(".");
}

export function readNotes(input: unknown, packageVersion: string) {
  return inspectNotes(input, packageVersion).notes;
}

export function inspectNotes(input: unknown, packageVersion: string) {
  const version = (input as { version?: unknown } | null)?.version;
  if (typeof version !== "string" || !version)
    return { notes: null, reason: "missing_version" } as const;
  if (!versionPattern.test(version)) return { notes: null, reason: "invalid_version" } as const;
  if (version !== packageVersion) return { notes: null, reason: "version_mismatch" } as const;
  const en = (input as { en?: unknown }).en;
  if (en == null || (Array.isArray(en) && !en.length))
    return { notes: null, reason: "missing_notes" } as const;
  const result = manifest.safeParse(input);
  if (!result.success) return { notes: null, reason: "invalid_notes" } as const;
  if (
    result.data.fr &&
    (result.data.fr.length !== result.data.en.length ||
      result.data.fr.some((item, index) => {
        const original = result.data.en[index];
        return (
          item.type !== original.type ||
          [...item.audiences].sort().join(",") !== [...original.audiences].sort().join(",")
        );
      }))
  ) {
    return { notes: null, reason: "invalid_translation" } as const;
  }
  return { notes: result.data, reason: "valid" } as const;
}

export function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function notesFingerprint(notes: ReleaseNotes) {
  // Reordering entries or adding a translation alone does not make old news a new release.
  return digest(
    JSON.stringify(
      notes.en
        .map(({ type, change, benefit, audiences }) =>
          JSON.stringify(
            [type, change, benefit, [...audiences].sort().join(",")].map((part) =>
              part.normalize("NFKC").toLowerCase().replace(/\s+/g, " "),
            ),
          ),
        )
        .sort(),
    ),
  );
}

function escape(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char] ?? char,
  );
}

export function renderRelease(
  notes: ReleaseNotes,
  language: ReleaseLanguage,
  audience: CustomerAudience,
) {
  return renderCopy(
    {
      version: notes.version,
      en: notes.en.filter((item) => item.audiences.includes(audience)),
      fr: notes.fr?.filter((item) => item.audiences.includes(audience)),
    },
    language,
  );
}

const privateManifest = z
  .object({
    version: z.string().regex(versionPattern),
    en: z.array(copyEntry).min(1).max(36),
    fr: z.array(copyEntry).min(1).max(36).optional(),
  })
  .strict();
type ReleaseCopy = z.infer<typeof privateManifest>;

// Private content is sourced only from server configuration, not from the bundled customer file.
export function readPrivateNotes(raw: string | undefined, version: string): ReleaseCopy | null {
  try {
    const parsed = privateManifest.safeParse(JSON.parse(raw ?? ""));
    if (!parsed.success || parsed.data.version !== version) return null;
    const { en, fr } = parsed.data;
    if (fr && (fr.length !== en.length || fr.some((item, index) => item.type !== en[index].type)))
      return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function renderCopy(notes: ReleaseCopy, language: ReleaseLanguage) {
  const french = language === "fr" && Boolean(notes.fr);
  const copy = french ? notes.fr! : notes.en;
  if (!copy.length) return null;
  const subject = `What’s new in Yes Planner · v${notes.version}`;
  const title = french ? `Les nouveautés de Yes Planner · v${notes.version}` : subject;
  const action = french ? "Ouvrir Yes Planner" : "Open Yes Planner";
  const preference = french ? "Préférences d’e-mails" : "Email preferences";
  const settings = `${productionOrigin}/settings?tab=notifications`;
  const labels = french
    ? { feature: "Nouveautés", improvement: "Améliorations", fix: "Corrections" }
    : { feature: "New features", improvement: "Improvements", fix: "Fixes" };
  const sections = groups
    .map((type) => ({
      title: labels[type],
      items: copy.filter((item) => item.type === type),
    }))
    .filter(({ items }) => items.length);
  const text = [
    title,
    ...sections.map(({ title, items }) =>
      [title, ...items.map(({ change, benefit }) => `• ${change} — ${benefit}`)].join("\n"),
    ),
    `${action}: ${productionOrigin}`,
    `${preference}: ${settings}`,
  ].join("\n\n");
  const updates = sections
    .map(
      ({ title, items }) =>
        `<h2 style="font-size:16px;color:#7a3348;margin:24px 0 8px">${title}</h2><ul style="padding-left:20px;margin:0">${items
          .map(
            ({ change, benefit }) =>
              `<li style="margin-bottom:10px"><strong>${escape(change)}</strong><br>${escape(benefit)}</li>`,
          )
          .join("")}</ul>`,
    )
    .join("");
  const html = `<!doctype html><html lang="${french ? "fr" : "en"}"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;background:#f7f3f0;color:#302a2b;font-family:Verdana,Geneva,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border:1px solid #eadfd9;border-radius:16px;font-family:Verdana,Geneva,sans-serif"><tr><td style="padding:26px 20px;font-size:14px;line-height:1.6"><strong style="color:#7a3348">Yes Planner</strong><h1 style="font-size:24px;line-height:1.3">${escape(title)}</h1>${updates}<table role="presentation" cellspacing="0" cellpadding="0" style="margin:26px 0"><tr><td bgcolor="#7a3348" style="border-radius:8px"><a style="display:inline-block;padding:13px 18px;color:#fff;text-decoration:none;font-weight:bold" href="${productionOrigin}">${action}</a></td></tr></table><a style="color:#7a3348;font-size:12px" href="${settings}">${preference}</a></td></tr></table></td></tr></table></body></html>`;
  return { subject, html, text };
}
