"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { IllustrativeServiceImage } from "@/lib/vendors/illustrative-covers";

type GalleryImage = { src: string; alt: string; caption?: string };

export function VendorProfileGallery({
  businessName,
  portfolioImages,
  illustrativeGallery,
  text,
}: {
  businessName: string;
  portfolioImages: string[];
  illustrativeGallery: IllustrativeServiceImage[];
  text: (value: string) => string;
}) {
  const isPortfolio = portfolioImages.length > 0;
  const images: GalleryImage[] = isPortfolio
    ? portfolioImages.map((src, index) => ({
        src,
        alt: `${businessName} ${text("portfolio image")} ${index + 1}`,
      }))
    : illustrativeGallery.map(({ service, src }) => ({
        src,
        alt: `${text(service)} ${text("service example")}`,
        caption: text(service),
      }));
  const [startIndex, setStartIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState(3);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const updateVisibleCount = () => {
      setVisibleCount(window.innerWidth <= 640 ? 1 : window.innerWidth <= 900 ? 2 : 3);
    };
    updateVisibleCount();
    window.addEventListener("resize", updateVisibleCount);
    return () => window.removeEventListener("resize", updateVisibleCount);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (activeIndex !== null && !dialog.open) dialog.showModal();
    if (activeIndex === null && dialog.open) dialog.close();
  }, [activeIndex]);

  if (!images.length) return null;

  const move = (offset: number) => {
    setStartIndex((current) => (current + offset + images.length) % images.length);
  };
  const visibleImages = Array.from(
    { length: Math.min(visibleCount, images.length) },
    (_, offset) => ({
      image: images[(startIndex + offset) % images.length],
      index: (startIndex + offset) % images.length,
    }),
  );
  const moveModal = (offset: number) => {
    setActiveIndex((current) =>
      current === null ? null : (current + offset + images.length) % images.length,
    );
  };

  return (
    <section
      aria-labelledby="vendor-profile-gallery-title"
      className="panel vendor-portfolio-panel"
    >
      <div className="vendor-gallery-heading">
        <div>
          <p className="eyebrow">{text(isPortfolio ? "Portfolio" : "Service examples")}</p>
          <h2 id="vendor-profile-gallery-title">
            {text(isPortfolio ? "Selected work" : "A look at these services")}
          </h2>
          {!isPortfolio && (
            <p className="text-yes-muted">
              {text("Illustrative examples, not photos of this vendor’s work.")}
            </p>
          )}
        </div>
        {images.length > 1 && (
          <div className="vendor-gallery-controls">
            <button
              aria-label={text("Previous images")}
              className="vendor-gallery-arrow"
              onClick={() => move(-1)}
              type="button"
            >
              <span aria-hidden="true">←</span>
            </button>
            <span aria-live="polite" className="vendor-gallery-count">
              {startIndex + 1} / {images.length}
            </span>
            <button
              aria-label={text("Next images")}
              className="vendor-gallery-arrow"
              onClick={() => move(1)}
              type="button"
            >
              <span aria-hidden="true">→</span>
            </button>
          </div>
        )}
      </div>
      <div className="vendor-profile-gallery-grid">
        {visibleImages.map(({ image, index }) => (
          <figure className="vendor-profile-gallery-item" key={`${image.src}-${index}`}>
            <button
              aria-label={`${text("View image")}: ${image.alt}`}
              className="vendor-profile-gallery-image-button"
              onClick={() => setActiveIndex(index)}
              type="button"
            >
              <Image
                alt={image.alt}
                className="vendor-profile-gallery-image"
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 900px) 50vw, 33vw"
                src={image.src}
                unoptimized={isPortfolio}
              />
              <span aria-hidden="true" className="vendor-gallery-zoom">
                +
              </span>
            </button>
            {image.caption && <figcaption>{image.caption}</figcaption>}
          </figure>
        ))}
      </div>
      <dialog
        aria-label={text(isPortfolio ? "Portfolio image viewer" : "Service example viewer")}
        className="vendor-gallery-lightbox"
        onCancel={(event) => {
          event.preventDefault();
          setActiveIndex(null);
        }}
        onClose={() => setActiveIndex(null)}
        onClick={(event) => {
          if (event.target === dialogRef.current) setActiveIndex(null);
        }}
        ref={dialogRef}
      >
        {activeIndex !== null && (
          <div className="vendor-gallery-lightbox-content">
            <button
              aria-label={text("Close image viewer")}
              className="vendor-gallery-lightbox-close"
              onClick={() => setActiveIndex(null)}
              type="button"
            >
              ×
            </button>
            {images.length > 1 && (
              <button
                aria-label={text("Previous image")}
                className="vendor-gallery-lightbox-arrow vendor-gallery-lightbox-previous"
                onClick={() => moveModal(-1)}
                type="button"
              >
                ←
              </button>
            )}
            <Image
              alt={images[activeIndex].alt}
              className="vendor-gallery-lightbox-image"
              height={1200}
              src={images[activeIndex].src}
              unoptimized
              width={1600}
            />
            {images.length > 1 && (
              <button
                aria-label={text("Next image")}
                className="vendor-gallery-lightbox-arrow vendor-gallery-lightbox-next"
                onClick={() => moveModal(1)}
                type="button"
              >
                →
              </button>
            )}
            <p aria-live="polite" className="vendor-gallery-lightbox-caption">
              {images[activeIndex].caption ?? images[activeIndex].alt}
              {images.length > 1 && ` · ${activeIndex + 1} / ${images.length}`}
            </p>
          </div>
        )}
      </dialog>
    </section>
  );
}
