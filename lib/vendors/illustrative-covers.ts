import type { VendorService } from "./services";

type FallbackPair = readonly [string, string];

const fallbackImagesByService = {
  Photography: [
    "/images/vendor-covers/photography-1.jpeg",
    "/images/vendor-covers/photography.jpeg",
  ],
  Videography: ["/images/vendor-covers/videography.webp", "/images/vendor-covers/photography.jpeg"],
  "Wedding planning": [
    "/images/vendor-covers/chat-prompt-5.jpeg",
    "/images/vendor-covers/chat-prompt-5-1.jpeg",
  ],
  Venue: [
    "/images/vendor-covers/4b8f3902-72fe-456f-a073-8b6614900e2e.webp",
    "/images/vendor-covers/Gemini_Generated_Image_njwbr4njwbr4njwb.jpeg",
  ],
  Catering: [
    "/images/vendor-covers/Gemini_Generated_Image_n1eqfen1eqfen1eq.jpeg",
    "/images/vendor-covers/Gemini_Generated_Image_gqbi6rgqbi6rgqbi.jpeg",
  ],
  Cake: [
    "/images/vendor-covers/Gemini_Generated_Image_gqbi6rgqbi6rgqbi.jpeg",
    "/images/vendor-covers/Gemini_Generated_Image_njwbr4njwbr4njwb.jpeg",
  ],
  Florist: [
    "/images/vendor-covers/florist.webp",
    "/images/vendor-covers/Gemini_Generated_Image_uwy4xvuwy4xvuwy4.jpeg",
  ],
  Decor: [
    "/images/vendor-covers/Gemini_Generated_Image_njwbr4njwbr4njwb.jpeg",
    "/images/vendor-covers/Gemini_Generated_Image_uwy4xvuwy4xvuwy4.jpeg",
  ],
  "Music & DJ": ["/images/vendor-covers/dj-1.jpeg", "/images/vendor-covers/dj-2.jpeg"],
  "Live entertainment": ["/images/vendor-covers/dj-2.jpeg", "/images/vendor-covers/dj-1.jpeg"],
  "Hair & makeup": [
    "/images/vendor-covers/Gemini_Generated_Image_8bqx878bqx878bqx.jpeg",
    "/images/vendor-covers/Gemini_Generated_Image_pght3cpght3cpght.jpeg",
  ],
  "Wedding attire": ["/images/vendor-covers/attire-1.jpeg", "/images/vendor-covers/attire-2.jpeg"],
  Stationery: [
    "/images/vendor-covers/Gemini_Generated_Image_44afac44afac44af.jpeg",
    "/images/vendor-covers/chat-prompt-5-1.jpeg",
  ],
  Transport: [
    "/images/vendor-covers/Gemini_Generated_Image_wldl9vwldl9vwldl.jpeg",
    "/images/vendor-covers/Gemini_Generated_Image_78g69j78g69j78g6.jpeg",
  ],
  Accommodation: [
    "/images/vendor-covers/accommodation-1.webp",
    "/images/vendor-covers/accommodation-2.jpeg",
  ],
  Celebrant: [
    "/images/vendor-covers/Gemini_Generated_Image_ypmccypmccypmccy.jpeg",
    "/images/vendor-covers/other.webp",
  ],
  Jewellery: [
    "/images/vendor-covers/Gemini_Generated_Image_1e1bwo1e1bwo1e1b.jpeg",
    "/images/vendor-covers/other.webp",
  ],
  Rentals: [
    "/images/vendor-covers/Gemini_Generated_Image_78g69j78g69j78g6.jpeg",
    "/images/vendor-covers/Gemini_Generated_Image_uwy4xvuwy4xvuwy4.jpeg",
  ],
  Other: [
    "/images/vendor-covers/other.webp",
    "/images/vendor-covers/Gemini_Generated_Image_njwbr4njwbr4njwb.jpeg",
  ],
} satisfies Record<VendorService, FallbackPair>;

const legacyServiceNames: Record<string, VendorService> = {
  dj: "Music & DJ",
  entertainment: "Live entertainment",
  "music and entertainment": "Live entertainment",
  venues: "Venue",
  flowers: "Florist",
  cakes: "Cake",
  décor: "Decor",
};

const serviceByNormalizedName = new Map<string, VendorService>(
  Object.keys(fallbackImagesByService).map((service) => [
    service.toLowerCase(),
    service as VendorService,
  ]),
);
for (const [legacyName, service] of Object.entries(legacyServiceNames)) {
  serviceByNormalizedName.set(legacyName, service);
}

type ProfileCoverInput = {
  id?: unknown;
  _id?: unknown;
  businessName?: unknown;
  seeded?: unknown;
  claimed?: unknown;
  ownerUserId?: unknown;
  profileImage?: unknown;
  services?: unknown;
};

export type IllustrativeServiceImage = { service: string; src: string };

function isIllustrativeMediaEligible(profile: ProfileCoverInput): boolean {
  return profile.seeded === true && !profile.claimed && !profile.ownerUserId;
}

function orderedServices(services: unknown): string[] {
  return Array.isArray(services)
    ? services.flatMap((service) =>
        typeof service === "string" && service.trim() ? [service.trim()] : [],
      )
    : [];
}

function serviceForName(name: string | undefined): VendorService {
  return name ? (serviceByNormalizedName.get(name.toLowerCase()) ?? "Other") : "Other";
}

function stableProfileKey(profile: ProfileCoverInput): string {
  const id = profile.id;
  if (typeof id === "string" && id.trim()) return id.trim();

  const objectId = profile._id;
  if (typeof objectId === "string" && objectId.trim()) return objectId.trim();
  if (objectId && typeof objectId === "object" && "toHexString" in objectId) {
    const toHexString = (objectId as { toHexString?: unknown }).toHexString;
    if (typeof toHexString === "function") return toHexString.call(objectId);
  }

  return typeof profile.businessName === "string" ? profile.businessName.trim() : "";
}

function profileVariantIndex(profile: ProfileCoverInput): 0 | 1 {
  const key = stableProfileKey(profile);
  if (!key) return 0;

  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
  }
  return ((hash >>> 0) % 2) as 0 | 1;
}

export function illustrativeVendorCover(profile: ProfileCoverInput): string | undefined {
  if (
    !isIllustrativeMediaEligible(profile) ||
    (typeof profile.profileImage === "string" && profile.profileImage.trim())
  ) {
    return;
  }

  return fallbackImagesByService[serviceForName(orderedServices(profile.services)[0])][
    profileVariantIndex(profile)
  ];
}

export function illustrativeVendorGallery(profile: ProfileCoverInput): IllustrativeServiceImage[] {
  if (!isIllustrativeMediaEligible(profile)) return [];

  const services = orderedServices(profile.services);
  const firstService = services[0] ?? "Other";
  const firstPair = fallbackImagesByService[serviceForName(firstService)];
  const variantIndex = profileVariantIndex(profile);
  const cover = firstPair[variantIndex];
  const used = new Set([cover]);
  const gallery: IllustrativeServiceImage[] = [];

  const addImage = (service: string, src: string) => {
    if (used.has(src)) return;
    used.add(src);
    gallery.push({ service, src });
  };

  // Every fallback profile gets a second matching photo even when it lists one service.
  addImage(firstService, firstPair[variantIndex === 0 ? 1 : 0]);

  for (const service of services.slice(1)) {
    const pair = fallbackImagesByService[serviceForName(service)];
    addImage(service, pair[variantIndex]);
  }

  return gallery;
}
