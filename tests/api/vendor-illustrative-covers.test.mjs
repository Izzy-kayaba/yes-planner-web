import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  illustrativeVendorCover,
  illustrativeVendorGallery,
} from "../../lib/vendors/illustrative-covers.ts";
import { vendorServices } from "../../lib/vendors/services.ts";

test("every supported service has a distinct, bundled cover", () => {
  const paths = vendorServices.map((service) =>
    illustrativeVendorCover({ seeded: true, services: [service] }),
  );
  assert.equal(new Set(paths).size, vendorServices.length);
  for (const path of paths) {
    assert.match(path, /^\/images\/vendor-covers\/[a-z]+\.webp$/);
    const asset = readFileSync(new URL(`../../public${path}`, import.meta.url));
    assert.equal(asset.toString("ascii", 0, 4), "RIFF");
    assert.equal(asset.toString("ascii", 8, 12), "WEBP");
    assert.ok(asset.length < 180_000, `Oversized marketplace cover: ${path}`);
  }
});

test("existing photos and business-managed listings are left untouched", () => {
  assert.equal(illustrativeVendorCover({ seeded: true, profileImage: " /media/real " }), undefined);
  assert.equal(illustrativeVendorCover({ seeded: true, ownerUserId: "owner" }), undefined);
  assert.equal(illustrativeVendorCover({ seeded: true, claimed: true }), undefined);
  assert.equal(illustrativeVendorCover({ seeded: false }), undefined);
  assert.equal(illustrativeVendorCover({}), undefined);
});

test("the first saved service wins, including Other; legacy names still work", () => {
  const pick = (services) => illustrativeVendorCover({ seeded: true, profileImage: " ", services });
  assert.equal(pick(["Other", "Catering"]), "/images/vendor-covers/other.webp");
  assert.equal(pick(["  VENUES ", "Catering"]), "/images/vendor-covers/venue.webp");
  assert.equal(pick(["DJ"]), "/images/vendor-covers/dj.webp");
  assert.equal(pick(["Entertainment"]), "/images/vendor-covers/entertainment.webp");
  assert.equal(pick(["Flowers"]), "/images/vendor-covers/florist.webp");
  assert.equal(pick(["not supported", "Cake"]), "/images/vendor-covers/other.webp");
  assert.equal(pick(undefined), "/images/vendor-covers/other.webp");
});

test("gallery follows service order, excluding the cover, duplicate images and unknown services", () => {
  assert.deepEqual(
    illustrativeVendorGallery({
      seeded: true,
      services: ["DJ", "Catering", "Music & DJ", "Other", "unknown", "cakes", "Cake"],
    }),
    [
      { service: "Catering", src: "/images/vendor-covers/catering.webp" },
      { service: "Other", src: "/images/vendor-covers/other.webp" },
      { service: "cakes", src: "/images/vendor-covers/cake.webp" },
    ],
  );
  assert.deepEqual(illustrativeVendorGallery({ seeded: true, services: ["Cake"] }), []);
  assert.deepEqual(illustrativeVendorGallery({ seeded: true }), []);
});

test("service examples never change business-managed photos or profiles", () => {
  const seeded = { seeded: true, services: ["Venue", "Accommodation"] };
  const profile = {
    ...seeded,
    profileImage: "/media/cover",
    portfolioImages: ["/media/selected-work"],
  };
  assert.equal(illustrativeVendorCover(profile), undefined);
  assert.deepEqual(illustrativeVendorGallery(profile), [
    { service: "Accommodation", src: "/images/vendor-covers/accommodation.webp" },
  ]);
  assert.deepEqual(profile.portfolioImages, ["/media/selected-work"]);
  assert.deepEqual(illustrativeVendorGallery({ ...seeded, claimed: true }), []);
  assert.deepEqual(illustrativeVendorGallery({ ...seeded, ownerUserId: "owner" }), []);
  assert.deepEqual(illustrativeVendorGallery({ ...seeded, seeded: false }), []);
});
