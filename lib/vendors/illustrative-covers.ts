import type { VendorService } from "./services";

const coverByService = {
  Photography: "photography",
  Videography: "videography",
  "Wedding planning": "planning",
  Venue: "venue",
  Catering: "catering",
  Cake: "cake",
  Florist: "florist",
  Decor: "decor",
  "Music & DJ": "dj",
  "Live entertainment": "entertainment",
  "Hair & makeup": "beauty",
  "Wedding attire": "attire",
  Stationery: "stationery",
  Transport: "transport",
  Accommodation: "accommodation",
  Celebrant: "celebrant",
  Jewellery: "jewellery",
  Rentals: "rentals",
  Other: "other",
} satisfies Record<VendorService, string>;

const legacyCovers = {
  dj: "dj",
  entertainment: "entertainment",
  "music and entertainment": "entertainment",
  venues: "venue",
  flowers: "florist",
  cakes: "cake",
  décor: "decor",
} as const;

const covers = new Map(
  Object.entries({ ...coverByService, ...legacyCovers }).map(([service, image]) => [
    service.toLowerCase(),
    image,
  ]),
);

type ProfileCoverInput = {
  seeded?: unknown;
  claimed?: unknown;
  ownerUserId?: unknown;
  profileImage?: unknown;
  services?: unknown;
};

export type IllustrativeServiceImage = { service: string; src: string };

const coverPath = (image: string) => `/images/vendor-covers/${image}.webp`;

function isIllustrativeMediaEligible(profile: ProfileCoverInput): boolean {
  // Never attach generated media to listings that a business owns or has claimed.
  return profile.seeded === true && !profile.claimed && !profile.ownerUserId;
}

function orderedServices(services: unknown): string[] {
  return Array.isArray(services)
    ? services.flatMap((service) =>
        typeof service === "string" && service.trim() ? [service.trim()] : [],
      )
    : [];
}

export function illustrativeVendorCover(profile: ProfileCoverInput): string | undefined {
  if (
    !isIllustrativeMediaEligible(profile) ||
    (typeof profile.profileImage === "string" && profile.profileImage.trim())
  ) {
    return;
  }

  const [first] = orderedServices(profile.services);
  return coverPath(covers.get(first?.toLowerCase() ?? "") ?? "other");
}

export function illustrativeVendorGallery(profile: ProfileCoverInput): IllustrativeServiceImage[] {
  if (!isIllustrativeMediaEligible(profile)) return [];

  const [first, ...additional] = orderedServices(profile.services);
  // Preserve stored service order and don't repeat the cover or show the same photo twice.
  const used = new Set([covers.get(first?.toLowerCase() ?? "") ?? "other"]);
  return additional.flatMap((service) => {
    const image = covers.get(service.toLowerCase());
    if (!image || used.has(image)) return [];
    used.add(image);
    return [{ service, src: coverPath(image) }];
  });
}
