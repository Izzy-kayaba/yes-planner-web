"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  ImagePlus,
  Link2,
  Trash2,
} from "lucide-react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { type KeyboardEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api/client";
import { useLanguage } from "@/components/providers/LanguageProvider";
import type { WeddingPhoto, WeddingPublication } from "@/lib/wedding-publication";
import { VenueAddressAutocomplete } from "@/features/weddings/VenueAddressAutocomplete";

const publicationThemes = [
  ["rose", "Rose"],
  ["blush", "Blush"],
  ["terracotta", "Terracotta"],
  ["sage", "Sage"],
  ["ocean", "Ocean"],
  ["lavender", "Lavender"],
  ["night", "Night"],
] as const;

function publicationDraftKey(value: WeddingPublication) {
  return JSON.stringify({
    displayName: value.displayName,
    partnerName: value.partnerName,
    weddingDate: value.weddingDate,
    hashtag: value.hashtag,
    story: value.story,
    venue: value.venue,
    venueAddress: value.venueAddress,
    directionsUrl: value.directionsUrl,
    mapUrl: value.mapUrl,
    theme: value.theme,
  });
}

function publicationStatusLabel(
  status: WeddingPublication["publicationStatus"],
  text: (value: string) => string,
) {
  if (status === "Published") return text("Published");
  if (status === "Unpublished") return text("Unpublished");
  if (status === "Archived") return text("Archived");
  return text("Draft");
}

export function WeddingPublicationBuilder({ initial }: { initial: WeddingPublication }) {
  const { weddingId } = useParams<{ weddingId: string }>();
  const { language, text } = useLanguage();
  const [value, setValue] = useState(initial);
  const [savedValue, setSavedValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const themeButtons = useRef(new Map<string, HTMLButtonElement>());
  const publicUrl =
    typeof window === "undefined"
      ? `/wedding/${value.publicSlug}`
      : `${window.location.origin}/wedding/${value.publicSlug}`;

  function update(field: keyof WeddingPublication, next: string) {
    setValue((current) => ({ ...current, [field]: next }));
  }

  function updateVenueAddress(details: { address: string; mapUrl: string; directionsUrl: string }) {
    setValue((current) => ({
      ...current,
      venueAddress: details.address,
      mapUrl: details.mapUrl,
      directionsUrl: details.directionsUrl,
    }));
  }

  const hasSelectedVenue = Boolean(value.venueAddress.trim() && value.mapUrl.trim());
  const hasUnsavedChanges = publicationDraftKey(value) !== publicationDraftKey(savedValue);
  const coverPhoto = value.photos.find((photo) => photo.isCover) ?? value.photos[0];
  const steps = [
    {
      id: "publication-content",
      title: text("Page content"),
      detail: text("Names, date and your story"),
      complete: Boolean(value.displayName && value.weddingDate),
    },
    {
      id: "publication-location",
      title: text("Venue and directions"),
      detail: text("Help guests find the celebration"),
      complete: Boolean(value.venue && value.venueAddress),
    },
    {
      id: "publication-photos",
      title: text("Photos and style"),
      detail: text("Choose a cover and page theme"),
      complete: value.photos.length > 0,
    },
    {
      id: "publication-preview",
      title: text("Review and share"),
      detail: text("Preview privately or publish for guests"),
      complete: value.publicationStatus === "Published",
    },
  ];
  const completedSteps = steps.filter((step) => step.complete).length;
  const mapPreviewUrl = hasSelectedVenue
    ? `https://www.google.com/maps?q=${encodeURIComponent(value.venueAddress)}&output=embed`
    : "";

  async function save(action: "save" | "publish" | "unpublish") {
    setSaving(true);
    try {
      const result = await apiRequest<WeddingPublication>(
        `/api/v1/weddings/${encodeURIComponent(weddingId)}/publication`,
        {
          method: "PUT",
          body: JSON.stringify({ ...value, action }),
        },
      );
      setValue(result);
      setSavedValue(result);
      toast.success(
        action === "publish"
          ? text("Your wedding page is live.")
          : action === "unpublish"
            ? text("Your page is now private.")
            : result.publicationStatus === "Published"
              ? text("Your published page has been updated.")
              : text("Website draft saved."),
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The wedding page could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function upload(files?: File | FileList) {
    const selected = files instanceof File ? [files] : files ? Array.from(files) : [];
    const imageFiles = selected.filter((file) =>
      ["image/jpeg", "image/png", "image/webp"].includes(file.type),
    );
    const availableSlots = Math.max(0, 30 - value.photos.length);
    if (!imageFiles.length) {
      toast.error(text("Choose JPG, PNG or WebP images."));
      return;
    }
    if (imageFiles.length > availableSlots) {
      toast.error(
        text(`You can add ${availableSlots} more image${availableSlots === 1 ? "" : "s"}.`),
      );
      return;
    }
    setUploading(true);
    try {
      for (const file of imageFiles) {
        const form = new FormData();
        form.append("file", file);
        const photo = await apiRequest<WeddingPhoto>(
          `/api/v1/weddings/${encodeURIComponent(weddingId)}/publication/photos`,
          { method: "POST", body: form },
        );
        setValue((current) => ({ ...current, photos: [...current.photos, photo] }));
      }
      toast.success(text(`${imageFiles.length} photo${imageFiles.length === 1 ? "" : "s"} added.`));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The photo could not be uploaded.");
    } finally {
      setUploading(false);
    }
  }

  async function remove(photo: WeddingPhoto) {
    try {
      await apiRequest(
        `/api/v1/weddings/${encodeURIComponent(weddingId)}/publication/photos/${photo.id}`,
        { method: "DELETE" },
      );
      setValue((current) => ({
        ...current,
        photos: current.photos.filter((item) => item.id !== photo.id),
      }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The photo could not be removed.");
    }
  }

  async function reorder(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= value.photos.length) return;
    const photos = [...value.photos];
    [photos[index], photos[target]] = [photos[target], photos[index]];
    const ordered = photos.map((photo, photoIndex) => ({ ...photo, sortOrder: photoIndex }));
    setValue((current) => ({ ...current, photos: ordered }));
    await apiRequest(`/api/v1/weddings/${encodeURIComponent(weddingId)}/publication/photos`, {
      method: "PUT",
      body: JSON.stringify({ photos: ordered }),
    });
  }

  async function setCover(photoId: string) {
    const ordered = value.photos.map((photo, index) => ({
      ...photo,
      sortOrder: index,
      isCover: photo.id === photoId,
    }));
    setValue((current) => ({ ...current, photos: ordered }));
    try {
      await apiRequest(`/api/v1/weddings/${encodeURIComponent(weddingId)}/publication/photos`, {
        method: "PUT",
        body: JSON.stringify({ photos: ordered }),
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The cover image could not be saved.");
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error(text("The link could not be copied. Select and copy the address instead."));
    }
  }

  function handleThemeKeyDown(event: KeyboardEvent<HTMLButtonElement>, theme: string) {
    const currentIndex = publicationThemes.findIndex(([name]) => name === theme);
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex += 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex -= 1;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = publicationThemes.length - 1;
    else return;
    event.preventDefault();
    const next = publicationThemes[(nextIndex + publicationThemes.length) % publicationThemes.length];
    if (next) {
      update("theme", next[0]);
      themeButtons.current.get(next[0])?.focus();
    }
  }

  return (
    <div className="publication-builder">
      <section className="panel publication-builder-intro">
        <div>
          <p className="eyebrow">{text("Wedding website")}</p>
          <h2>{text("Build the page your guests will see")}</h2>
          <p>
            {text(
              "Keep it private while you work. When everything feels right, publish it and share one simple address.",
            )}
          </p>
        </div>
        <div className="publication-status-stack">
          <span
            className={`status-pill ${value.publicationStatus === "Published" ? "status-pill-sage" : "status-pill-gold"}`}
          >
            {publicationStatusLabel(value.publicationStatus, text)}
          </span>
          <span
            aria-live="polite"
            className={`publication-save-state ${hasUnsavedChanges ? "is-unsaved" : "is-saved"}`}
          >
            {hasUnsavedChanges ? text("Unsaved edits") : text("Saved for preview")}
          </span>
        </div>
      </section>

      <section className="panel publication-journey">
        <div className="publication-journey-heading">
          <div>
            <p className="eyebrow">{text("A clear path to sharing")}</p>
            <h3>{text("Your guest page, one step at a time")}</h3>
          </div>
          <span className="publication-progress-count">
            {completedSteps} / {steps.length} {text("ready")}
          </span>
        </div>
        <nav aria-label={text("Wedding website setup progress")} className="publication-steps">
          {steps.map((step, index) => (
            <Link href={`#${step.id}`} key={step.id}>
              <span className={`publication-step-number ${step.complete ? "complete" : ""}`}>
                {step.complete ? <Check aria-hidden="true" size={15} /> : index + 1}
              </span>
              <span className="publication-step-copy">
                <strong>{step.title}</strong>
                <small>{step.detail}</small>
              </span>
            </Link>
          ))}
        </nav>
        <p className="publication-privacy-note">
          {value.publicationStatus === "Published"
            ? text("Your page is public. Save changes to update it or unpublish it to hide it.")
            : text("Your page stays private until you choose Publish. Only guest-facing details belong here.")}
        </p>
      </section>

      <div className="publication-quick-actions" aria-label={text("Website actions")}>
        <button className="button button-secondary" disabled={saving} onClick={() => void save("save")} type="button">
          {saving
            ? text("Saving…")
            : text(value.publicationStatus === "Published" ? "Save live updates" : "Save draft")}
        </button>
        <Link className="button button-secondary" href={`/wedding-preview/${encodeURIComponent(weddingId)}`} rel="noreferrer" target="_blank">
          <ExternalLink size={15} /> {text("Preview privately")}
        </Link>
        {value.publicationStatus === "Published" ? (
          <button className="button button-primary" disabled={saving} onClick={() => void save("unpublish")} type="button">
            {text("Unpublish")}
          </button>
        ) : (
          <button className="button button-primary" disabled={saving} onClick={() => void save("publish")} type="button">
            {saving ? text("Publishing…") : text("Publish page")}
          </button>
        )}
      </div>

      <section className="panel publication-builder-section" id="publication-content">
        <div className="panel-header">
          <div>
            <p className="eyebrow">{text("1 · Publication content")}</p>
            <h3>{text("Choose what guests should see")}</h3>
          </div>
        </div>
        <div className="publication-summary-grid">
          <div>
            <span className="field-label">{text("Couple")}</span>
            <strong>{value.displayName || text("Wedding couple")}</strong>
          </div>
          <div>
            <span className="field-label">{text("Wedding date")}</span>
            <strong>{formatWeddingDate(value.weddingDate, language)}</strong>
          </div>
          <div>
            <span className="field-label">{text("Public address")}</span>
            <strong className="publication-generated-address">
              {value.publicationStatus === "Published"
                ? publicUrl
                : text("Available after publishing")}
            </strong>
          </div>
          <label>
            <span className="field-label">{text("Hashtag")}</span>
            <input
              value={value.hashtag}
              onChange={(event) => update("hashtag", event.target.value)}
              placeholder="#EmmaAndJames"
            />
          </label>
        </div>
        <label>
            <span className="field-label">
              {text("Your story")} <em>({text("optional")})</em>
          </span>
          <textarea
            rows={5}
            value={value.story}
            onChange={(event) => update("story", event.target.value)}
            placeholder={text("Tell guests how your story began…")}
          />
        </label>
      </section>

      <section className="panel publication-builder-section" id="publication-location">
        <div className="panel-header">
          <div>
            <p className="eyebrow">{text("2 · Guest-facing details")}</p>
            <h3>{text("Help guests arrive with confidence")}</h3>
          </div>
        </div>
        <div className="venue-details-layout">
          <div className="venue-details-fields">
            <div className="publication-readonly-field">
              <span className="field-label">{text("Venue name")} *</span>
              <input aria-label={text("Venue name")} readOnly value={value.venue || text("Not provided yet")} />
              <small className="field-help">{text("Managed from your wedding details.")}</small>
            </div>
            <label>
              <span className="field-label">{text("Venue address")} *</span>
              <VenueAddressAutocomplete value={value.venueAddress} onChange={updateVenueAddress} />
            </label>
            <label>
                <span className="field-label">
                {text("Directions link")} <em>({text("optional")})</em>
              </span>
              <input
                inputMode="url"
                onChange={(event) => update("directionsUrl", event.target.value)}
                placeholder={text("https://www.google.com/maps/...")}
                type="url"
                value={value.directionsUrl}
              />
            </label>
          </div>
          <div
            className={`venue-map-preview ${hasSelectedVenue ? "has-location" : "is-placeholder"}`}
          >
            {hasSelectedVenue ? (
              <iframe
                title={`Map showing ${value.venueAddress}`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                src={mapPreviewUrl}
              />
            ) : (
              <div className="venue-map-empty" aria-live="polite">
                <span>{text("Choose a suggested address to place your venue accurately.")}</span>
              </div>
            )}
            {value.directionsUrl || value.mapUrl ? (
              <a href={value.directionsUrl || value.mapUrl} rel="noreferrer" target="_blank">
                {text("Open in Google Maps")} <ExternalLink size={13} />
              </a>
            ) : null}
          </div>
        </div>
      </section>

      <section className="panel publication-builder-section" id="publication-photos">
        <div className="panel-header">
          <div>
            <p className="eyebrow">{text("3 · Photos and design")}</p>
            <h3>{text("Choose the feeling of the page")}</h3>
          </div>
        </div>
        <div className="theme-choices" role="radiogroup" aria-label={text("Visual theme")}>
          {publicationThemes.map(([theme, label]) => (
            <button
              aria-checked={value.theme === theme}
              className={`theme-choice theme-choice-${theme} ${value.theme === theme ? "selected" : ""}`}
              key={theme}
              onClick={() => update("theme", theme)}
              onKeyDown={(event) => handleThemeKeyDown(event, theme)}
              ref={(element) => {
                if (element) themeButtons.current.set(theme, element);
                else themeButtons.current.delete(theme);
              }}
              role="radio"
              tabIndex={value.theme === theme ? 0 : -1}
              type="button"
            >
              <span />
              {text(label)}
            </button>
          ))}
        </div>
        <label
          className={`publication-upload ${isDragging ? "is-dragging" : ""}`}
          onDragEnter={(event) => {
            event.preventDefault();
            if (!uploading) setIsDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setIsDragging(false);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragging(false);
            if (!uploading) void upload(event.dataTransfer.files);
          }}
        >
          <span className="publication-upload-content">
            <ImagePlus size={20} />
            <span>
              <strong>{uploading ? text("Uploading…") : text("Add wedding photos")}</strong>
              <small>
                {uploading
                  ? text("Please wait while your images are added")
                  : text("Drop images here or browse · JPG, PNG or WebP · up to 30 images")}
              </small>
            </span>
          </span>
          <input
            accept="image/jpeg,image/png,image/webp"
            disabled={uploading}
            multiple
            onChange={(event) => void upload(event.target.files ?? undefined)}
            type="file"
          />
        </label>
        {value.photos.length ? (
          <div className="publication-photo-grid">
            {value.photos.map((photo, index) => (
              <article
                className={`publication-photo ${photo.isCover ? "is-cover" : ""}`}
                key={photo.id}
              >
                <img alt={photo.alt} src={photo.url} />
                <div className="publication-photo-actions">
                  <button
                    aria-label={text("Move photo up")}
                    disabled={index === 0}
                    onClick={() => void reorder(index, -1)}
                    type="button"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    aria-label={text("Move photo down")}
                    disabled={index === value.photos.length - 1}
                    onClick={() => void reorder(index, 1)}
                    type="button"
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    aria-label={text("Remove photo")}
                    onClick={() => void remove(photo)}
                    type="button"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                {photo.isCover ? (
                  <span className="publication-cover-label">{text("Cover image")}</span>
                ) : (
                  <button
                    className="publication-set-cover"
                    onClick={() => void setCover(photo.id)}
                    type="button"
                  >
                    {text("Use as cover")}
                  </button>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="publication-empty-photos">
            {text("Your first photo becomes the cover image automatically.")}
          </div>
        )}
      </section>

      <section className="panel publication-preview-card" id="publication-preview">
        <div className="publication-preview-copy">
          <p className="eyebrow">{text("4 · Preview and publication")}</p>
          <h3>
            {value.publicationStatus === "Published"
              ? text("Your page is live")
              : text("Ready when you are")}
          </h3>
          <p>
            {value.publicationStatus === "Published"
              ? text("Share the address below with your guests.")
              : text("Save a draft to keep working privately, or publish when the story is complete.")}
          </p>
        </div>
        <article className="publication-live-preview" aria-label={text("Current page preview")}>
          <div className="publication-live-preview-image">
            {coverPhoto ? (
              <img alt={coverPhoto.alt} src={coverPhoto.url} />
            ) : (
              <span>{text("Your cover photo will appear here")}</span>
            )}
            <span className="publication-live-preview-tag">{text("Guest page")}</span>
          </div>
          <div className="publication-live-preview-content">
            <p className="eyebrow">{text("A glimpse of your page")}</p>
            <h4>{value.displayName || text("Wedding couple")}</h4>
            <p>{formatWeddingDate(value.weddingDate, language)}</p>
            <small>
              {(value.story || text("Your welcome message will appear here for guests.")).slice(0, 180)}
              {(value.story.length > 180) ? "…" : ""}
            </small>
          </div>
        </article>
        {value.publicationStatus === "Published" ? (
          <div className="publication-link">
            <Link2 size={15} />
            <span>{publicUrl}</span>
            <button onClick={() => void copyLink()} type="button">
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? text("Copied") : text("Copy link")}
            </button>
          </div>
        ) : (
          <p className="publication-draft-note">
            {hasUnsavedChanges
              ? text("The card above reflects your current edits. Private preview opens the last saved draft; save first to include these changes.")
              : text("The card above and private preview reflect your saved draft. Only wedding managers can open the private preview.")}
          </p>
        )}
        {value.publicationStatus === "Published" && hasUnsavedChanges ? (
          <p className="publication-draft-note is-live-edit-note">
            {text("These edits are not live yet. Saving updates the published page immediately.")}
          </p>
        ) : null}
        <div className="publication-actions">
          <button
            className="button button-secondary"
            disabled={saving}
            onClick={() => void save("save")}
            type="button"
          >
            {text(value.publicationStatus === "Published" ? "Save live updates" : "Save draft")}
          </button>
          <Link
            className="button button-secondary"
            href={`/wedding-preview/${encodeURIComponent(weddingId)}`}
            rel="noreferrer"
            target="_blank"
          >
            <ExternalLink size={15} /> {text("Preview privately")}
          </Link>
          {value.publicationStatus === "Published" ? (
            <>
              <Link
                className="button button-secondary"
                href={`/wedding/${value.publicSlug}`}
                rel="noreferrer"
                target="_blank"
              >
                <ExternalLink size={15} /> {text("View page")}
              </Link>
              <button
                className="button button-primary"
                disabled={saving}
                onClick={() => void save("unpublish")}
                type="button"
              >
                {text("Unpublish")}
              </button>
            </>
          ) : (
            <button
              className="button button-primary"
              disabled={saving}
              onClick={() => void save("publish")}
              type="button"
            >
              {saving ? text("Publishing…") : text("Publish page")}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function formatWeddingDate(value: string, language: "en" | "fr") {
  if (!value) return language === "fr" ? "Non renseignée" : "Not provided yet";
  return new Intl.DateTimeFormat(language === "fr" ? "fr-ZA" : "en-ZA", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}
