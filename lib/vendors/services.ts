// Purpose: implements lib/vendors/services.ts for the Yes Planner web application.
export const vendorServices = [
  "Photography",
  "Videography",
  "Wedding planning",
  "Venue",
  "Catering",
  "Cake",
  "Florist",
  "Decor",
  "Music & DJ",
  "Live entertainment",
  "Hair & makeup",
  "Wedding attire",
  "Stationery",
  "Transport",
  "Accommodation",
  "Celebrant",
  "Jewellery",
  "Rentals",
  "Other",
] as const;

export type VendorService = (typeof vendorServices)[number];

export function isVendorService(value: string): value is VendorService {
  return vendorServices.includes(value as VendorService);
}

export const weddingPlanningService: VendorService = "Wedding planning";

export function offersWeddingPlanning(services: unknown): boolean {
  return Array.isArray(services) && services.includes(weddingPlanningService);
}
