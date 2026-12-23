import { parsePhoneNumberFromString } from "libphonenumber-js";

export const smartImportFields = {
  guests: ["name", "phoneNumber", "group", "email"],
  budget: ["name", "committed", "planned", "currency"],
  seating: ["name", "capacity", "group", "shape", "guests"],
} as const;
export type SmartModule = keyof typeof smartImportFields;
export type SmartRow = Record<string, string>;
export const SMART_IMPORT_LIMIT = 50;
export type ExistingSmartRecord = { recordId: string; module: string; data: Record<string, unknown> };
export type SmartPlan = { errors: string[]; inserts: Array<{ module: SmartModule; data: Record<string, unknown> }>; updates: Array<{ recordId: string; data: Record<string, unknown> }> };

export function isSmartModule(value: string): value is SmartModule {
  return Object.hasOwn(smartImportFields, value);
}

// AI output is untrusted. Only the selected module's known fields may reach the importer.
export function parseSmartRows(module: SmartModule, value: unknown): SmartRow[] {
  if (!Array.isArray(value) || !value.length || value.length > SMART_IMPORT_LIMIT) throw Error("Import between 1 and 50 rows at a time.");
  return value.map((row) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw Error("Invalid import row.");
    const record = row as Record<string, unknown>;
    if (Object.keys(record).some((key) => !(smartImportFields[module] as readonly string[]).includes(key))) throw Error("Invalid import field.");
    return Object.fromEntries(smartImportFields[module].map((field) => {
      const val = record[field];
      if (typeof val !== "string" || val.length > 1200) throw Error("Invalid import value.");
      return [field, val.trim()];
    }));
  });
}

const norm = (value: unknown) => typeof value === "string" ? value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase() : "";
const groups = ["Family", "Friends", "Workmates", "Acquaintance"];
function choice(value: string, options: readonly string[]) { return options.find((item) => norm(item) === norm(value)); }
function minorAmount(value: string) {
  // A blank/unclear value is not zero: users must confirm numeric values explicitly.
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return null;
  const n = Math.round(Number(value) * 100);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

export function planSmartImport(module: SmartModule, rows: SmartRow[], existing: ExistingSmartRecord[]): SmartPlan {
  const plan: SmartPlan = { errors: [], inserts: [], updates: [] };
  const guests = existing.filter((r) => r.module === "guests");
  const tables = existing.filter((r) => r.module === "seating");
  const budgets = existing.filter((r) => r.module === "budget");
  const usedNames = new Set<string>();
  const usedPhones = new Set(guests.map((r) => norm(r.data.phoneNumber)).filter(Boolean));
  const usedEmails = new Set(guests.map((r) => norm(r.data.email)).filter(Boolean));
  const assignedGuests = new Set<string>();
  const usedChairs = new Map<string, Set<number>>();
  rows.forEach((row, index) => {
    const fail = (message: string) => plan.errors.push(`Row ${index + 1}: ${message}`);
    const name = row.name.trim();
    const nameKey = norm(name);
    if (!name || name.length > 150) { fail("Enter a valid name."); return; }
    if (module === "guests") {
      const phone = parsePhoneNumberFromString(row.phoneNumber);
      const group = choice(row.group, groups);
      const email = row.email.toLowerCase();
      if (!phone?.isValid() || !group) { fail("Enter a valid international WhatsApp number and guest group."); return; }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { fail("Enter a valid email or leave it blank."); return; }
      if (usedPhones.has(norm(phone.number)) || (email && usedEmails.has(email)) || guests.some((g) => norm(g.data.name) === nameKey) || usedNames.has(nameKey)) { fail("Possible duplicate guest. Remove this row or use a unique guest name and contact."); return; }
      usedPhones.add(norm(phone.number)); if (email) usedEmails.add(email); usedNames.add(nameKey);
      plan.inserts.push({ module, data: { name, phoneNumber: phone.number, email, group, isCouple: false, hasChildren: false, status: "Pending", meal: "", table: "" } });
    } else if (module === "budget") {
      const committed = minorAmount(row.committed), planned = minorAmount(row.planned);
      const currency = row.currency.toUpperCase();
      if (committed === null || planned === null || !["ZAR", "USD"].includes(currency)) { fail("Confirm committed and planned amounts, and currency (ZAR or USD)."); return; }
      if (usedNames.has(nameKey) || budgets.some((r) => norm(r.data.name) === nameKey)) { fail("Possible duplicate budget item. Remove or rename this row."); return; }
      usedNames.add(nameKey);
      plan.inserts.push({ module, data: { name, amountMinor: committed, budgetMinor: planned, currency, color: "#8d4656" } });
    } else {
      if (usedNames.has(nameKey)) { fail("Use one row per table; list all guests in that row."); return; }
      usedNames.add(nameKey);
      const matches = tables.filter((t) => norm(t.data.name) === nameKey);
      if (matches.length > 1) { fail("More than one table has this name."); return; }
      const table = matches[0];
      const cap = table ? Number(table.data.capacity) : Number(row.capacity);
      if (!Number.isInteger(cap) || cap < 1 || cap > 50 || (table && row.capacity && Number(row.capacity) !== cap)) { fail("Confirm table capacity (1–50); existing capacity cannot be changed here."); return; }
      const group = choice(row.group, [...groups, "Mixed"]);
      const shape = choice(row.shape, ["round", "rectangle", "bride"]);
      if (!table && (!group || !shape)) { fail("Choose a group and shape for the new table."); return; }
      const tableName = table ? String(table.data.name) : name;
      const occupied = guests.filter((g) => norm(g.data.table) === nameKey);
      if (occupied.some((g) => !Number.isInteger(g.data.seatIndex) || Number(g.data.seatIndex) < 0 || Number(g.data.seatIndex) >= cap)) { fail("Existing table has unresolved seat assignments. Review it first."); return; }
      const chairs = usedChairs.get(nameKey) ?? new Set(occupied.map((g) => Number(g.data.seatIndex)));
      usedChairs.set(nameKey, chairs);
      const names = row.guests.split(/[;\n]/).map((v) => v.trim()).filter(Boolean);
      if (!names.length && table) { fail("This table already exists; add guest names or remove this row."); return; }
      if (!table) plan.inserts.push({ module, data: { name: tableName, label: group, capacity: cap, shape } });
      for (const entry of names) {
        const [guestName, requested, ...extra] = entry.split("|").map((v) => v.trim());
        const possible = guests.filter((g) => norm(g.data.name) === norm(guestName));
        if (extra.length || possible.length !== 1) { fail("Each guest must match exactly one existing guest name: " + guestName); continue; }
        const guest = possible[0];
        if (assignedGuests.has(guest.recordId) || (norm(guest.data.table) && norm(guest.data.table) !== "unassigned")) { fail("Guest already has a seat or appears more than once: " + guestName); continue; }
        if (requested && !/^\d+$/.test(requested)) { fail("Chair number must be a whole number: " + guestName); continue; }
        const seat = requested ? Number(requested) - 1 : Array.from({ length: cap }, (_, i) => i).find((i) => !chairs.has(i));
        if (seat === undefined || !Number.isInteger(seat) || seat < 0 || seat >= cap || chairs.has(seat)) { fail("No available requested chair for " + guestName); continue; }
        chairs.add(seat); assignedGuests.add(guest.recordId);
        plan.updates.push({ recordId: guest.recordId, data: { ...guest.data, table: tableName, seatIndex: seat } });
      }
    }
  });
  return plan;
}
