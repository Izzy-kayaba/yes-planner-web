// Purpose: implements tests/auth/country.test.mjs for the Yes Planner web application.
import assert from "node:assert/strict";
import test from "node:test";
import { countryDisplayName, countryOptions, resolveBusinessCountry } from "../../lib/countries.ts";
import { appendCountryPath, appendZaPath, normalizeCountry } from "../../lib/country.ts";

test("normalizes SA to the ISO country code ZA", () => {
  assert.equal(normalizeCountry("sa"), "ZA");
});

test("adds the ZA prefix once for South African paths", () => {
  assert.equal(appendZaPath("/marketplace", "ZA"), "/za/marketplace");
  assert.equal(appendZaPath("/za/marketplace", "ZA"), "/za/marketplace");
});

test("adds a dynamic two-letter country prefix for other detected countries", () => {
  assert.equal(appendCountryPath("/marketplace", "FR"), "/fr/marketplace");
  assert.equal(appendCountryPath("/fr/marketplace", "FR"), "/fr/marketplace");
  assert.equal(appendCountryPath("/marketplace", ""), "/marketplace");
});

test("uses the detected country for non-South-African paths", () => {
  assert.equal(appendCountryPath("/marketplace", "US"), "/us/marketplace");
});

test("renders country codes and legacy names in both app languages", () => {
  for (const value of ["ZA", "za", " South Africa ", "Afrique du Sud"]) {
    assert.equal(countryDisplayName(value, "en"), "South Africa");
    assert.equal(countryDisplayName(value, "fr"), "Afrique du Sud");
  }
  assert.equal(countryDisplayName("SA", "en"), "Saudi Arabia");
  assert.equal(countryDisplayName("CI", "fr"), "Côte d’Ivoire");
  assert.equal(countryDisplayName(" ", "fr"), "");
  assert.equal(countryDisplayName("Cape Town", "fr"), "Cape Town");
});

test("all selectable country codes have matching names in English and French", () => {
  for (const language of ["en", "fr"]) {
    for (const { value, label } of countryOptions(language)) {
      assert.notEqual(label, value, value);
      assert.equal(countryDisplayName(value, language), label, value);
    }
  }
});

test("preselected vendor countries provide both values required at save", () => {
  assert.deepEqual(resolveBusinessCountry({ countryCode: "", serviceArea: "" }, "ZA"), {
    countryCode: "ZA",
    serviceArea: "ZA",
  });
  assert.deepEqual(resolveBusinessCountry({ countryCode: "ZA", serviceArea: "" }), {
    countryCode: "ZA",
    serviceArea: "ZA",
  });
  assert.deepEqual(resolveBusinessCountry({ countryCode: "", serviceArea: "France" }, "ZA"), {
    countryCode: "FR",
    serviceArea: "France",
  });
  assert.deepEqual(
    resolveBusinessCountry({ countryCode: "US", serviceArea: "Portland, Oregon" }, "ZA"),
    { countryCode: "US", serviceArea: "Portland, Oregon" },
  );
  assert.deepEqual(resolveBusinessCountry({ countryCode: "", serviceArea: "" }, "XX"), {
    countryCode: "",
    serviceArea: "",
  });
});
