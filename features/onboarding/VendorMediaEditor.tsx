"use client";

import { Camera, ImagePlus, Images, LoaderCircle, Trash2, Upload } from "lucide-react";
import Image from "next/image";
import { useRef, type ChangeEvent } from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";

export const portfolioImageLimit = 6;
const imageTypes = "image/jpeg,image/png,image/webp";

type Props = {
  cover: string;
  portfolio: string[];
  uploading: "cover" | "portfolio" | null;
  disabled: boolean;
  onCover: (event: ChangeEvent<HTMLInputElement>) => void;
  onPortfolio: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemoveCover: () => void;
  onRemovePortfolio: (index: number) => void;
};

export function VendorMediaEditor({
  cover,
  portfolio,
  uploading,
  disabled,
  onCover,
  onPortfolio,
  onRemoveCover,
  onRemovePortfolio,
}: Props) {
  const { text } = useLanguage();
  const coverInput = useRef<HTMLInputElement>(null);
  const portfolioInput = useRef<HTMLInputElement>(null);
  const busy = disabled || uploading !== null;
  const full = portfolio.length >= portfolioImageLimit;
  const addPhotos = () => portfolioInput.current?.click();

  return (
    <div className="vendor-media">
      <section className="vendor-media-section" aria-labelledby="vendor-cover-heading">
        <div className="onboarding-section-heading">
          <span aria-hidden="true">3</span>
          <div>
            <h2 id="vendor-cover-heading">{text("Profile image")}</h2>
            <p>{text("Choose the main image that represents your business in search results.")}</p>
          </div>
        </div>
        <div className="vendor-cover-card">
          <div className="vendor-cover-preview" aria-busy={uploading === "cover"}>
            {cover ? (
              <Image
                alt={text("Cover photo preview")}
                fill
                sizes="(max-width: 560px) 80vw, 300px"
                src={cover}
                unoptimized
              />
            ) : (
              <Camera size={32} strokeWidth={1.45} aria-hidden="true" />
            )}
          </div>
          <div className="vendor-media-copy">
            <strong>{text(cover ? "Cover photo preview" : "Add a cover photo")}</strong>
            <p>
              {text(
                "Choose a photo with the main subject in the centre so it looks good when cropped.",
              )}
            </p>
            <div className="vendor-media-actions">
              <button
                className="vendor-media-button"
                type="button"
                disabled={busy}
                onClick={() => coverInput.current?.click()}
              >
                {uploading === "cover" ? (
                  <LoaderCircle className="vendor-media-spinner" size={17} aria-hidden="true" />
                ) : (
                  <Upload size={17} aria-hidden="true" />
                )}
                {text(
                  uploading === "cover"
                    ? "Uploading photos…"
                    : cover
                      ? "Replace photo"
                      : "Choose photo",
                )}
              </button>
              {cover && (
                <button
                  className="vendor-media-remove"
                  type="button"
                  disabled={busy}
                  onClick={onRemoveCover}
                >
                  {text("Remove photo")}
                </button>
              )}
            </div>
          </div>
        </div>
        <input
          ref={coverInput}
          id="vendor-profile-image"
          hidden
          type="file"
          accept={imageTypes}
          disabled={busy}
          onChange={onCover}
        />
      </section>
      <section className="vendor-media-section" aria-labelledby="vendor-portfolio-heading">
        <div className="onboarding-section-heading">
          <span aria-hidden="true">4</span>
          <div>
            <h2 id="vendor-portfolio-heading">{text("Portfolio images")}</h2>
            <p>
              {text(
                "Show selected examples of your work. These images are separate from your profile image.",
              )}
            </p>
          </div>
        </div>
        <div className="vendor-gallery-card" aria-busy={uploading === "portfolio"}>
          <div className="vendor-gallery-status">
            <span>
              <Images size={17} aria-hidden="true" />
              {text("Work gallery")}
            </span>
            <span role="status" className="vendor-gallery-count">
              {uploading === "portfolio"
                ? text("Uploading photos…")
                : `${portfolio.length} / ${portfolioImageLimit}`}
            </span>
          </div>
          {portfolio.length ? (
            <ul className="vendor-gallery-tiles" aria-label={text("Portfolio images")}>
              {portfolio.map((image, index) => (
                <li className="vendor-gallery-tile" key={`${image}-${index}`}>
                  <Image
                    alt={`${text("Portfolio photo")} ${index + 1}`}
                    fill
                    sizes="(max-width: 560px) 42vw, 200px"
                    src={image}
                    unoptimized
                  />
                  <button
                    className="vendor-gallery-delete"
                    type="button"
                    disabled={busy}
                    aria-label={`${text("Remove portfolio photo")} ${index + 1}`}
                    onClick={() => onRemovePortfolio(index)}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
              {!full && (
                <li className="vendor-gallery-tile">
                  <button
                    className="vendor-gallery-add"
                    type="button"
                    disabled={busy}
                    onClick={addPhotos}
                  >
                    {uploading === "portfolio" ? (
                      <LoaderCircle className="vendor-media-spinner" size={22} aria-hidden="true" />
                    ) : (
                      <ImagePlus size={22} aria-hidden="true" />
                    )}
                    {text(uploading === "portfolio" ? "Uploading photos…" : "Add photos")}
                  </button>
                </li>
              )}
            </ul>
          ) : (
            <div className="vendor-gallery-empty">
              <span className="vendor-gallery-mark">
                <Images size={29} strokeWidth={1.5} aria-hidden="true" />
              </span>
              <div className="vendor-media-copy">
                <strong>{text("Start with your best work")}</strong>
                <p>{text("You can choose multiple photos at once.")}</p>
              </div>
              <button
                className="vendor-media-button"
                type="button"
                disabled={busy}
                onClick={addPhotos}
              >
                {uploading === "portfolio" ? (
                  <LoaderCircle className="vendor-media-spinner" size={17} aria-hidden="true" />
                ) : (
                  <ImagePlus size={17} aria-hidden="true" />
                )}
                {text(uploading === "portfolio" ? "Uploading photos…" : "Add photos")}
              </button>
            </div>
          )}
          <small>{text("Up to 6 JPG, PNG or WebP images, each smaller than 5 MB.")}</small>
        </div>
        <input
          ref={portfolioInput}
          id="vendor-portfolio-images"
          hidden
          type="file"
          accept={imageTypes}
          multiple
          disabled={busy || full}
          onChange={onPortfolio}
        />
      </section>
    </div>
  );
}
