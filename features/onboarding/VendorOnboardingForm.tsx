"use client";

import { useCurrency } from "@/components/providers/CurrencyProvider";
import { VendorMediaEditor, portfolioImageLimit } from "./VendorMediaEditor";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button } from "@/components/ui/Button";
import { apiRequest } from "@/lib/api/client";
import { vendorServices, weddingPlanningService } from "@/lib/vendors/services";
import { CharacterCount } from "@/components/forms/CharacterCount";
import { FieldLabel } from "@/components/forms/FieldLabel";
import { CurrencyChoice } from "@/components/currency/CurrencyChoice";
import type { SupportedCurrency } from "@/lib/currency";
import { inferMoneyRange, vendorPriceRanges } from "@/lib/estimate-ranges";
import { YesSelect } from "@/components/ui/YesSelect";
import { countryOptions, resolveBusinessCountry } from "@/lib/countries";
import { validateVendorPriceRange } from "@/lib/vendors/pricing";

export type VendorOnboardingValue = {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  businessName: string;
  contactName: string;
  bio: string;
  services: string[];
  serviceArea: string;
  countryCode: string;
  priceCurrency?: "USD" | "ZAR";
  currency?: SupportedCurrency;
  currencyPreferenceSet?: boolean;
  startingPriceMinMinor: number;
  startingPriceMaxMinor: number;
  startingPriceMinor: number;
  startingPriceRangeKey?: string;
  website: string;
  instagramHandle: string;
  profileImage: string;
  portfolioImages: string[];
};

const emptyValue: VendorOnboardingValue = {
  firstName: "",
  lastName: "",
  phoneNumber: "",
  businessName: "",
  contactName: "",
  bio: "",
  services: [],
  serviceArea: "",
  countryCode: "",
  startingPriceMinMinor: 0,
  startingPriceMaxMinor: 0,
  startingPriceMinor: 0,
  website: "",
  instagramHandle: "",
  profileImage: "",
  portfolioImages: [],
  currency: "USD",
};

type ClaimableProfile = {
  id: string;
  businessName: string;
  services: string[];
  serviceArea: string;
};

async function uploadImage(file: File) {
  const body = new FormData();
  body.set("file", file);
  return apiRequest<{ id: string; url: string }>("/api/v1/media", { method: "POST", body });
}

async function removeImage(url: string) {
  const id = url.split("/").at(-1);
  if (id) await apiRequest(`/api/v1/media/${id}`, { method: "DELETE" });
}

export function VendorOnboardingForm({
  accountType = "Vendor",
  initialValue,
  regionalCountry,
}: {
  accountType?: "Vendor" | "Venue";
  initialValue?: VendorOnboardingValue;
  regionalCountry?: string;
}) {
  // Keep venue defaults distinct from vendor defaults because venue accounts have a separate service boundary.
  const router = useRouter();
  const { language, text } = useLanguage();
  const { currency: regionalCurrency } = useCurrency();
  const [value, setValue] = useState(() => {
    const initial = initialValue ?? emptyValue;
    const startingValue = { ...initial, ...resolveBusinessCountry(initial, regionalCountry) };
    if (accountType !== "Venue") {
      return {
        ...startingValue,
        services: startingValue.services.filter((service) => service !== "Venue"),
      };
    }
    const services = startingValue.services.filter((service) => service !== weddingPlanningService);
    if (!services.includes("Venue")) services.unshift("Venue");
    return { ...startingValue, services };
  });
  const priceCurrency = value.priceCurrency ?? regionalCurrency;
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"cover" | "portfolio" | null>(null);
  const mediaInFlight = useRef(false);
  const [removedImages, setRemovedImages] = useState<string[]>([]);
  const [claimableProfiles, setClaimableProfiles] = useState<ClaimableProfile[]>([]);
  const [selectedBusinessProfileId, setSelectedBusinessProfileId] = useState("");
  const [claimsLoading, setClaimsLoading] = useState(false);

  // Convert legacy range-based profiles into the new explicit minimum and maximum fields when editing.
  useEffect(() => {
    if ((process.env.NEXT_PUBLIC_DATA_SOURCE ?? "api") !== "api") return;
    const controller = new AbortController();
    setClaimsLoading(true);
    fetch("/api/v1/vendor-profile/claimable", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Business listings could not be loaded.");
        return (await response.json()) as ClaimableProfile[];
      })
      .then(setClaimableProfiles)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        toast.error(
          text(error instanceof Error ? error.message : "Business listings could not be loaded."),
        );
      })
      .finally(() => setClaimsLoading(false));
    return () => controller.abort();
  }, [text]);

  function update<K extends keyof VendorOnboardingValue>(
    field: K,
    nextValue: VendorOnboardingValue[K],
  ) {
    setValue((current) => ({ ...current, [field]: nextValue }));
  }

  function toggleService(service: string) {
    if (accountType === "Venue" && (service === "Venue" || service === weddingPlanningService))
      return;
    update(
      "services",
      value.services.includes(service)
        ? value.services.filter((item) => item !== service)
        : [...value.services, service],
    );
  }

  function removeCover() {
    if (value.profileImage) setRemovedImages((current) => [...current, value.profileImage]);
    update("profileImage", "");
  }

  async function selectProfileImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || mediaInFlight.current) return;
    mediaInFlight.current = true;
    setUploading("cover");
    try {
      const uploaded = await uploadImage(file);
      if (value.profileImage) setRemovedImages((current) => [...current, value.profileImage]);
      update("profileImage", uploaded.url);
    } catch (error) {
      toast.error(text(error instanceof Error ? error.message : "Invalid image."));
    } finally {
      mediaInFlight.current = false;
      setUploading(null);
    }
  }

  async function addPortfolioImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length || mediaInFlight.current) return;
    const remaining = Math.max(0, portfolioImageLimit - value.portfolioImages.length);
    if (files.length > remaining) {
      toast.error(text("Choose only as many photos as you have spaces left."));
      return;
    }
    mediaInFlight.current = true;
    setUploading("portfolio");
    try {
      // Keep photos that uploaded successfully even if another file in the batch fails.
      const results = await Promise.allSettled(files.map(uploadImage));
      const newImages = results.flatMap((result) =>
        result.status === "fulfilled" ? [result.value.url] : [],
      );
      if (newImages.length) {
        update("portfolioImages", [...value.portfolioImages, ...newImages]);
      }
      const failure = results.find((result) => result.status === "rejected");
      if (failure?.status === "rejected") {
        toast.error(
          text(failure.reason instanceof Error ? failure.reason.message : "Invalid image."),
        );
      }
    } finally {
      mediaInFlight.current = false;
      setUploading(null);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mediaInFlight.current || saving) return;
    const claimingExisting = Boolean(selectedBusinessProfileId);
    if (value.firstName.trim().length < 2 || value.lastName.trim().length < 2) {
      toast.error(text("Enter your first and last name."));
      return;
    }
    if (!value.phoneNumber.trim()) {
      toast.error(text("Enter a phone number with its country code."));
      return;
    }
    if (!claimingExisting && !value.services.length) {
      toast.error(text("Select at least one service."));
      return;
    }
    if (!claimingExisting && !value.countryCode) {
      toast.error(text("Select a country"));
      return;
    }
    // Reject an inverted range before sending it to the API so the user receives immediate feedback.
    if (!claimingExisting) {
      const priceValidation = validateVendorPriceRange(
        value.startingPriceMinMinor,
        value.startingPriceMaxMinor,
      );
      if (!priceValidation.valid) {
        toast.error(text(priceValidation.message));
        return;
      }
    }
    const startingPriceRangeKey = claimingExisting
      ? ""
      : value.startingPriceRangeKey ||
        inferMoneyRange(vendorPriceRanges, value.startingPriceMinMinor);
    setSaving(true);
    try {
      if (claimingExisting) {
        await apiRequest("/api/v1/vendor-profile/claim", {
          method: "POST",
          body: JSON.stringify({
            profileId: selectedBusinessProfileId,
            firstName: value.firstName,
            lastName: value.lastName,
            phoneNumber: value.phoneNumber,
          }),
        });
      } else {
        await apiRequest("/api/v1/vendor-profile", {
          method: "PUT",
          body: JSON.stringify({
            ...value,
            startingPriceMinor: value.startingPriceMinMinor,
            priceCurrency,
            currency: undefined,
            startingPriceMinMinor: value.startingPriceMinMinor,
            startingPriceMaxMinor: value.startingPriceMaxMinor,
            startingPriceRangeKey,
          }),
        });
      }
      if (!claimingExisting) {
        // Delete only after the saved profile no longer references the photo, even if it was used twice.
        const kept = new Set([value.profileImage, ...value.portfolioImages]);
        await Promise.all(
          [...new Set(removedImages)]
            .filter((image) => !kept.has(image))
            .map((image) => removeImage(image).catch(() => undefined)),
        );
      }
      setRemovedImages([]);
      toast.success(text(claimingExisting ? "Business claim submitted." : "Vendor profile saved."));
      router.push("/vendor");
      router.refresh();
    } catch (error) {
      toast.error(
        text(error instanceof Error ? error.message : "Vendor profile could not be saved."),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="panel onboarding-form grid gap-6" onSubmit={save}>
      <div className="onboarding-section-heading">
        <span>1</span>
        <div>
          <h2>{text("About you")}</h2>
          <p>{text("These details belong to your account and are not part of your public business listing.")}</p>
        </div>
      </div>
      <div className="form-row">
        <label>
          <FieldLabel required>{text("First name")}</FieldLabel>
          <input
            autoComplete="given-name"
            id="vendor-first-name"
            name="firstName"
            onChange={(event) => update("firstName", event.target.value)}
            required
            value={value.firstName}
          />
        </label>
        <label>
          <FieldLabel required>{text("Last name")}</FieldLabel>
          <input
            autoComplete="family-name"
            id="vendor-last-name"
            name="lastName"
            onChange={(event) => update("lastName", event.target.value)}
            required
            value={value.lastName}
          />
        </label>
        <label>
          <FieldLabel required>{text("Phone number")}</FieldLabel>
          <input
            autoComplete="tel"
            id="vendor-phone-number"
            inputMode="tel"
            name="phoneNumber"
            onChange={(event) => update("phoneNumber", event.target.value)}
            placeholder="+1 555 123 4567"
            required
            type="tel"
            value={value.phoneNumber}
          />
          <small className="form-hint">{text("Include your country code.")}</small>
        </label>
      </div>
      <div className="onboarding-section-heading">
        <span>2</span>
        <div>
          <h2>{text("Business profile")}</h2>
          <p>{text("This information appears in marketplace searches and your public profile.")}</p>
        </div>
      </div>
      <div className="form-row">
        <label>
          <FieldLabel required={!selectedBusinessProfileId}>{text("Business name")}</FieldLabel>
          <input
            id="vendor-business-name"
            name="businessName"
            onChange={(event) => update("businessName", event.target.value)}
            required={!selectedBusinessProfileId}
            value={value.businessName}
          />
        </label>
        <label>
          <FieldLabel required={!selectedBusinessProfileId}>{text("Contact name")}</FieldLabel>
          <input
            id="vendor-contact-name"
            name="contactName"
            onChange={(event) => update("contactName", event.target.value)}
            required={!selectedBusinessProfileId}
            value={value.contactName}
          />
        </label>
        <CurrencyChoice
          field="price"
          value={priceCurrency}
          onChange={(next) => update("priceCurrency", next)}
          text={text}
        />
      </div>
      <label>
        <FieldLabel required={!selectedBusinessProfileId}>
          {text("Business description")}
        </FieldLabel>
        <textarea
          id="vendor-description"
          maxLength={2000}
          minLength={30}
          name="bio"
          onChange={(event) => update("bio", event.target.value)}
          placeholder={text(
            "Describe your approach, experience and what makes your service special.",
          )}
          required={!selectedBusinessProfileId}
          rows={5}
          value={value.bio}
        />
        <CharacterCount value={value.bio} min={30} max={2000} />
      </label>

      <div className="onboarding-section-heading">
        <span>3</span>
        <div>
          <h2>
            <FieldLabel required={!selectedBusinessProfileId}>
              {text("Services offered")}
            </FieldLabel>
          </h2>
          <p>{text("Choose every service couples can request from you.")}</p>
        </div>
      </div>
      <div
        aria-label={text("Services offered")}
        className="service-picker"
        role="group"
        tabIndex={0}
      >
        {vendorServices
          .filter((service) => accountType === "Venue" || service !== "Venue")
          .filter((service) => accountType !== "Venue" || service !== weddingPlanningService)
          .map((service) => (
            <button
              aria-pressed={value.services.includes(service)}
              aria-disabled={accountType === "Venue" && service === "Venue"}
              className={value.services.includes(service) ? "selected" : ""}
              key={service}
              onClick={() => toggleService(service)}
              type="button"
            >
              {text(service)}
            </button>
          ))}
      </div>
      <div className="form-row">
        <label>
          <FieldLabel required={!selectedBusinessProfileId}>
            {text("Minimum price")} ({priceCurrency})
          </FieldLabel>
          <input
            id="vendor-minimum-price"
            min="0"
            name="startingPriceMinMinor"
            onChange={(event) =>
              update("startingPriceMinMinor", Math.round(Number(event.target.value) * 100))
            }
            required={!selectedBusinessProfileId}
            step="0.01"
            type="number"
            value={value.startingPriceMinMinor / 100 || ""}
          />
        </label>
        <label>
          <FieldLabel required={!selectedBusinessProfileId}>
            {text("Maximum price")} ({priceCurrency})
          </FieldLabel>
          <input
            id="vendor-maximum-price"
            min={value.startingPriceMinMinor / 100}
            name="startingPriceMaxMinor"
            onChange={(event) =>
              update("startingPriceMaxMinor", Math.round(Number(event.target.value) * 100))
            }
            required={!selectedBusinessProfileId}
            step="0.01"
            type="number"
            value={value.startingPriceMaxMinor / 100 || ""}
          />
        </label>
        <label>
          <FieldLabel required={!selectedBusinessProfileId}>{text("Service area")}</FieldLabel>
          <YesSelect
            ariaLabel={text("Service area")}
            id="vendor-service-area"
            name="serviceArea"
            onChange={(countryCode) =>
              setValue((current) =>
                current.countryCode === countryCode
                  ? current
                  : { ...current, serviceArea: countryCode, countryCode },
              )
            }
            options={countryOptions(language)}
            placeholder={text("Select a country")}
            required={!selectedBusinessProfileId}
            value={value.countryCode}
          />
        </label>
        {(claimsLoading || claimableProfiles.length > 0) && (
          <label>
            <FieldLabel>{text("Claim an existing business listing (optional)")}</FieldLabel>
            <YesSelect
              ariaLabel={text("Business listing to claim")}
              singleLine
              disabled={claimsLoading}
              onChange={setSelectedBusinessProfileId}
              options={[
                ...(claimsLoading
                  ? [{ value: "", label: text("Loading listings…") }]
                  : [{ value: "", label: text("Create a new business profile") }]),
                ...claimableProfiles.map((profile) => ({
                  value: profile.id,
                  label: `${profile.businessName}${profile.serviceArea ? ` · ${profile.serviceArea}` : ""}`,
                })),
              ]}
              value={selectedBusinessProfileId}
            />
          </label>
        )}
      </div>
      <div className="form-row">
        <label>
          {text("Website")}
          <input
            id="vendor-website"
            name="website"
            onChange={(event) => update("website", event.target.value)}
            placeholder="https://"
            type="url"
            value={value.website}
          />
        </label>
        <label>
          {text("Instagram handle")}
          <input
            id="vendor-instagram"
            name="instagramHandle"
            onChange={(event) => update("instagramHandle", event.target.value)}
            placeholder="@business"
            value={value.instagramHandle}
          />
        </label>
      </div>

      <VendorMediaEditor
        cover={value.profileImage}
        portfolio={value.portfolioImages}
        uploading={uploading}
        disabled={saving}
        onCover={selectProfileImage}
        onPortfolio={addPortfolioImages}
        onRemoveCover={removeCover}
        onRemovePortfolio={(index) => {
          setRemovedImages((current) => [...current, value.portfolioImages[index]]);
          update(
            "portfolioImages",
            value.portfolioImages.filter((_, item) => item !== index),
          );
        }}
      />
      <div className="settings-actions">
        <Button disabled={saving || uploading !== null} type="submit">
          {saving ? text("Saving…") : text("Save and continue")}
        </Button>
      </div>
    </form>
  );
}
