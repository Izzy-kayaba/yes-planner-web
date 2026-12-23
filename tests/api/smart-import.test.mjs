import assert from "node:assert/strict";
import test from "node:test";
import { detectSmartFile, isSmartFileName } from "../../lib/smart-import/files.ts";
import { parseSmartRows, planSmartImport } from "../../lib/smart-import/plan.ts";

const guest = (id, name, table = "", seatIndex = undefined) => ({ module: "guests", recordId: id, data: { name, table, seatIndex, phoneNumber: "+120255501" + id.padStart(2,"0"), email: "" } });
const table = (id, name, capacity) => ({ module: "seating", recordId: id, data: { name, capacity, shape: "round", label: "Family" } });

test("unknown AI fields and missing values cannot be committed", () => {
  assert.throws(() => parseSmartRows("guests", [{ name: "Test", phoneNumber: "", group: "", email: "", malicious: "send money" }]));
  const rows = parseSmartRows("guests", [{ name: "Test", phoneNumber: "", group: "", email: "" }]);
  assert.equal(planSmartImport("guests", rows, []).errors.length, 1);
});

test("guest import creates only pending guest records and rejects duplicates", () => {
  const row = { name: "Sample Friend", phoneNumber: "+12025550120", group: "Friends", email: "sample@example.test" };
  const plan = planSmartImport("guests", [row], []);
  assert.deepEqual(plan.errors, []);
  assert.equal(plan.inserts[0].data.status, "Pending");
  assert.equal(plan.inserts[0].data.table, "");
  assert.equal(planSmartImport("guests", [row, row], []).errors.length, 1);
  assert.equal(planSmartImport("guests", [row], [{ module: "guests", recordId: "old", data: row }]).errors.length, 1);
});

test("budget amounts must be explicit, safe minor units and currency", () => {
  const row = { name: "Flowers", committed: "125.50", planned: "150.00", currency: "ZAR" };
  const plan = planSmartImport("budget", [row], []);
  assert.deepEqual(plan.errors, []);
  assert.equal(plan.inserts[0].data.amountMinor, 12550);
  assert.equal(plan.inserts[0].data.budgetMinor, 15000);
  for (const committed of ["", "NaN", "-1", "12.999", "1,000"]) assert.equal(planSmartImport("budget", [{ ...row, committed }], []).errors.length, 1);
  assert.equal(planSmartImport("budget", [{ ...row, currency: "" }], []).errors.length, 1);
});

test("seating matches existing unique guests and preserves source chair numbers", () => {
  const plan = planSmartImport("seating", [{ name: "Table 1", capacity: "3", group: "Family", shape: "round", guests: "Alice | 2; Bob" }], [guest("1", "Alice"), guest("2", "Bob")]);
  assert.deepEqual(plan.errors, []);
  assert.equal(plan.inserts.length, 1);
  assert.equal(plan.updates[0].data.seatIndex, 1);
  assert.equal(plan.updates[1].data.seatIndex, 0);
});

test("seating refuses unknown or ambiguous names, existing assignments and full chairs", () => {
  const base = { name: "Table 1", capacity: "1", group: "Family", shape: "round", guests: "Alice" };
  assert.ok(planSmartImport("seating", [base], []).errors.length);
  assert.ok(planSmartImport("seating", [base], [guest("1","Alice"), guest("2","Alice")]).errors.length);
  assert.ok(planSmartImport("seating", [base], [guest("1","Alice","Another table",0)]).errors.length);
  assert.ok(planSmartImport("seating", [base], [table("t","Table 1",1),guest("1","Alice"),guest("2","Bob","Table 1",0)]).errors.length);
  assert.ok(planSmartImport("seating", [{...base,capacity:"2"}], [table("t","Table 1",1),guest("1","Alice")]).errors.length);
});

test("smart import accepts bounded supported document signatures, not disguised executable files", () => {
  assert.equal(isSmartFileName("Guest list.XLSX"), true);
  assert.equal(isSmartFileName("sheet.xlsm"), false);
  assert.equal(isSmartFileName("script.exe"), false);
  assert.equal(detectSmartFile("file.xlsx", Uint8Array.from([80,75,3,4,0,0])).mime, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  assert.equal(detectSmartFile("sheet.xls", Uint8Array.from([208,207,17,224,161,177,26,225])).mime,"application/vnd.ms-excel");
  assert.equal(detectSmartFile("budget.pdf", Buffer.from("%PDF-1.5")).mime,"application/pdf");
  assert.equal(detectSmartFile("budget.csv", Buffer.from("name,amount\nFlowers,100")).mime,"text/csv");
  assert.equal(detectSmartFile("malicious.xlsx", Buffer.from("MZ executable")), null);
  assert.equal(detectSmartFile("malicious.csv", Uint8Array.from([0,1,2,3])), null);
  assert.equal(detectSmartFile("private account document.docx", Uint8Array.from([80,75,3,4,0])).filename,"import.docx");
});
