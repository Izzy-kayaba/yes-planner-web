import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  illustrativeVendorCover,
  illustrativeVendorGallery,
} from "../../lib/vendors/illustrative-covers.ts";
import { vendorServices } from "../../lib/vendors/services.ts";

test("every supported service has two distinct bundled fallback images", () => {
  const paths = vendorServices.map((service) =>
    illustrativeVendorCover({ seeded: true, services: [service] }),
  );
  assert.equal(new Set(paths).size, vendorServices.length);
  for (const service of vendorServices) {
    const cover = illustrativeVendorCover({ seeded: true, services: [service] });
    const [galleryImage] = illustrativeVendorGallery({ seeded: true, services: [service] });
    assert.ok(cover);
    assert.ok(galleryImage, `${service} should have a second fallback image`);
    assert.notEqual(cover, galleryImage.src, `${service} fallbacks should be distinct`);
    for (const path of [cover, galleryImage.src]) {
      assert.match(
        path,
        /^\/(?:assets\/.+\.(?:jpeg|webp)|images\/vendor-covers\/.+\.(?:jpeg|webp))$/,
      );
      const asset = readFileSync(new URL(`../../public${path}`, import.meta.url));
      assert.ok(asset.length > 0, `Missing fallback image: ${path}`);
    }
  }
});

test("existing photos and business-managed listings are left untouched", () => {
  assert.equal(illustrativeVendorCover({ seeded: true, profileImage: " /media/real " }), undefined);
  assert.equal(illustrativeVendorCover({ seeded: true, ownerUserId: "owner" }), undefined);
  assert.equal(illustrativeVendorCover({ seeded: true, claimed: true }), undefined);
  assert.equal(illustrativeVendorCover({ seeded: false }), undefined);
  assert.equal(illustrativeVendorCover({}), undefined);
});

test("the first saved service selects the cover; legacy names still work", () => {
  const pick = (services) => illustrativeVendorCover({ seeded: true, profileImage: " ", services });
  assert.equal(pick(["Other", "Catering"]), "/images/vendor-covers/other.webp");
  assert.equal(
    pick(["  VENUES ", "Catering"]),
    "/images/vendor-covers/4b8f3902-72fe-456f-a073-8b6614900e2e.webp",
  );
  assert.equal(pick(["DJ"]), "/images/vendor-covers/dj-1.jpeg");
  assert.equal(pick(["Entertainment"]), "/images/vendor-covers/dj-2.jpeg");
  assert.equal(pick(["Flowers"]), "/images/vendor-covers/florist.webp");
  assert.equal(pick(["not supported", "Cake"]), "/images/vendor-covers/other.webp");
  assert.equal(pick(undefined), "/images/vendor-covers/other.webp");
  assert.equal(pick(["Wedding planning"]), "/images/vendor-covers/chat-prompt-5.jpeg");
});

test("business identity consistently selects either cover option across profiles", () => {
  const profiles = Array.from({ length: 20 }, (_, index) => ({
    _id: `profile-${index}`,
    seeded: true,
    services: ["Wedding planning"],
  }));
  const covers = profiles.map((profile) => illustrativeVendorCover(profile));

  assert.equal(
    new Set(covers).size,
    2,
    "seeded planning profiles should use both available fallback covers",
  );
  assert.equal(
    illustrativeVendorCover(profiles[0]),
    illustrativeVendorCover({ ...profiles[0] }),
    "the same business should keep the same cover after reload",
  );

  for (const profile of profiles) {
    const cover = illustrativeVendorCover(profile);
    const [alternate] = illustrativeVendorGallery(profile);
    assert.ok(alternate);
    assert.notEqual(alternate.src, cover);
  }
});

test("images explicitly marked do-not-use never enter fallback covers or galleries", () => {
  for (const service of vendorServices) {
    const profile = { _id: `excluded-assets-${service}`, seeded: true, services: [service] };
    const paths = [
      illustrativeVendorCover(profile),
      ...illustrativeVendorGallery(profile).map(({ src }) => src),
    ];

    for (const path of paths) {
      assert.ok(path);
      assert.equal(path.toLowerCase().includes("do-not-use"), false, `${service}: ${path}`);
    }
  }

  const planningProfile = {
    _id: "wedding-planning-exclusion-check",
    seeded: true,
    services: ["Wedding planning"],
  };
  const planningPaths = [
    illustrativeVendorCover(planningProfile),
    ...illustrativeVendorGallery(planningProfile).map(({ src }) => src),
  ];
  assert.equal(planningPaths.includes("/assets/chat-prompt-3.jpeg"), false);
  assert.equal(planningPaths.includes("/assets/chat-prompt-4.jpeg"), false);
});

test("gallery follows service order, excluding the cover, duplicate images and unknown services", () => {
  assert.deepEqual(
    illustrativeVendorGallery({
      seeded: true,
      services: ["DJ", "Catering", "Music & DJ", "Other", "unknown", "cakes", "Cake"],
    }),
    [
      { service: "DJ", src: "/images/vendor-covers/dj-2.jpeg" },
      {
        service: "Catering",
        src: "/images/vendor-covers/Gemini_Generated_Image_n1eqfen1eqfen1eq.jpeg",
      },
      { service: "Other", src: "/images/vendor-covers/other.webp" },
      {
        service: "cakes",
        src: "/images/vendor-covers/Gemini_Generated_Image_gqbi6rgqbi6rgqbi.jpeg",
      },
    ],
  );
  assert.deepEqual(illustrativeVendorGallery({ seeded: true, services: ["Cake"] }), [
    { service: "Cake", src: "/images/vendor-covers/Gemini_Generated_Image_njwbr4njwbr4njwb.jpeg" },
  ]);
  assert.equal(illustrativeVendorGallery({ seeded: true }).length, 1);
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
    { service: "Venue", src: "/images/vendor-covers/Gemini_Generated_Image_njwbr4njwbr4njwb.jpeg" },
    { service: "Accommodation", src: "/images/vendor-covers/accommodation-1.webp" },
  ]);
  assert.deepEqual(profile.portfolioImages, ["/media/selected-work"]);
  assert.deepEqual(illustrativeVendorGallery({ ...seeded, claimed: true }), []);
  assert.deepEqual(illustrativeVendorGallery({ ...seeded, ownerUserId: "owner" }), []);
  assert.deepEqual(illustrativeVendorGallery({ ...seeded, seeded: false }), []);
});
