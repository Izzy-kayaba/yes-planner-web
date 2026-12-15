"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { WeddingPhoto, WeddingPublication } from "@/lib/wedding-publication";
import { PublicWeddingCountdown } from "@/features/public-wedding/PublicWeddingCountdown";
import type { Language } from "@/lib/i18n";

type PublicItem = { data?: Record<string, unknown> };

const copy = {
  en: {
    invited: "You’re invited",
    discover: "Discover the details",
    dayAlmost: "Our day is almost here",
    story: "Our story",
    welcome: "Welcome",
    withLove: "With love, from",
    couple: "the couple",
    cannotWait: "We cannot wait to celebrate with you.",
    defaultStory: "Join {name} for a beautiful day filled with love, laughter and memories.",
    storyFallback: "This story is shown in the couple’s original wording.",
    coupleGallery: "The two of us",
    theDay: "The day",
    detailsSoon: "Details coming soon",
    directions: "Get directions",
    locationPending: "Venue location details are coming soon.",
    mapFallback: "Use the directions link for the latest venue information.",
    programme: "The programme",
    moment: "Wedding moment",
    programmeFallback: "Programme text is shown in the couple’s original wording.",
    hope: "We hope to see you",
    cannotWaitTogether: "Can’t wait to celebrate together.",
    secureRsvp: "Have a personal invitation? Open the secure RSVP link sent to you by the couple.",
    madeWith: "Made with",
    photo: "Wedding photograph",
    english: "English",
    french: "Français",
    language: "Guest language",
  },
  fr: {
    invited: "Vous êtes invité(e)",
    discover: "Découvrir les détails",
    dayAlmost: "Notre grand jour approche",
    story: "Notre histoire",
    welcome: "Bienvenue",
    withLove: "Avec amour, de la part de",
    couple: "des mariés",
    cannotWait: "Nous avons hâte de célébrer avec vous.",
    defaultStory: "Rejoignez {name} pour une belle journée remplie d’amour, de rires et de souvenirs.",
    storyFallback: "Cette histoire est présentée dans les mots d’origine des mariés.",
    coupleGallery: "Nous deux",
    theDay: "Le grand jour",
    detailsSoon: "Détails à venir",
    directions: "Itinéraire",
    locationPending: "Les informations sur le lieu seront bientôt disponibles.",
    mapFallback: "Utilisez le lien d’itinéraire pour les dernières informations sur le lieu.",
    programme: "Le programme",
    moment: "Moment du mariage",
    programmeFallback: "Le programme est présenté dans les mots d’origine des mariés.",
    hope: "Nous espérons vous voir",
    cannotWaitTogether: "Nous avons hâte de célébrer ensemble.",
    secureRsvp: "Vous avez reçu une invitation personnelle ? Ouvrez le lien RSVP sécurisé envoyé par les mariés.",
    madeWith: "Créé avec",
    photo: "Photo du mariage",
    english: "English",
    french: "Français",
    language: "Langue des invités",
  },
} as const;

export function PublicWeddingPage({
  wedding,
  timeline,
}: {
  wedding: WeddingPublication;
  timeline: PublicItem[];
}) {
  const [language, setLanguage] = useState<Language>("en");
  const labels = copy[language];
  const cover = wedding.photos.find((photo) => photo.isCover) ?? wedding.photos[0];
  const gallery = wedding.photos.filter((photo) => photo.id !== cover?.id);
  const hasMap = Boolean(wedding.venueAddress.trim() || wedding.mapUrl.trim());
  const formatDate = (value: string) => formatWeddingDate(value, language);
  useEffect(() => {
    document.title = language === "fr"
      ? `${wedding.displayName} · Notre mariage`
      : `${wedding.displayName} · Our wedding`;
    const description = language === "fr"
      ? `Rejoignez ${wedding.displayName} pour leur grand jour.`
      : `Join ${wedding.displayName} on their wedding day.`;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "description");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", description);
  }, [language, wedding.displayName]);
  return (
    <main className={`public-wedding public-wedding-${wedding.theme}`} lang={language}>
      <div className="public-wedding-language" aria-label={labels.language}>
        <span>{labels.language}</span>
        <button aria-pressed={language === "en"} onClick={() => setLanguage("en")} type="button">
          {labels.english}
        </button>
        <button aria-pressed={language === "fr"} onClick={() => setLanguage("fr")} type="button">
          {labels.french}
        </button>
      </div>
      <section className="public-wedding-hero public-wedding-hero-editorial">
        <div className="public-wedding-hero-copy">
          <p className="public-wedding-kicker">{labels.invited}</p>
          <h1>{wedding.displayName}</h1>
          <p className="public-wedding-date">{formatDate(wedding.weddingDate)}</p>
          {wedding.hashtag ? <p className="public-wedding-hashtag">{wedding.hashtag}</p> : null}
          <Link className="public-wedding-scroll-cue" href="#the-day">
            {labels.discover} <span aria-hidden="true">↓</span>
          </Link>
          <PublicWeddingCountdown language={language} weddingDate={wedding.weddingDate} />
        </div>
        {cover ? (
          <img className="public-wedding-cover" src={cover.url} alt={cover.alt} />
        ) : (
          <div className="public-wedding-cover-placeholder" aria-hidden="true">
            <span>{wedding.displayName}</span>
            <small>{labels.dayAlmost}</small>
          </div>
        )}
      </section>

      <div className="public-wedding-content">
        <section className="public-wedding-section public-wedding-story">
          <p className="public-wedding-label">{wedding.story ? labels.story : labels.welcome}</p>
          <h2>
            {wedding.story
              ? `${labels.withLove} ${wedding.partnerName || labels.couple}`
              : labels.cannotWait}
          </h2>
          <p>
            {wedding.story ||
              labels.defaultStory.replace("{name}", wedding.displayName)}
          </p>
          {wedding.story ? <small className="public-wedding-translation-note">{labels.storyFallback}</small> : null}
        </section>
        {gallery.length ? (
          <section className="public-wedding-section">
            <p className="public-wedding-label">{labels.coupleGallery}</p>
            <div className="public-wedding-gallery">
              {gallery.map((photo) => (
                <img key={photo.id} src={photo.url} alt={photo.alt || labels.photo} loading="lazy" />
              ))}
            </div>
          </section>
        ) : null}
        <section className="public-wedding-section public-wedding-details" id="the-day">
          <div>
            <p className="public-wedding-label">{labels.theDay}</p>
            <h2>{formatDate(wedding.weddingDate)}</h2>
            <p>{wedding.venue || labels.detailsSoon}</p>
            {wedding.venueAddress ? <p>{wedding.venueAddress}</p> : null}
            {wedding.directionsUrl ? (
              <a
                className="public-wedding-button"
                href={wedding.directionsUrl}
                rel="noreferrer"
                target="_blank"
              >
                {labels.directions}
              </a>
            ) : null}
          </div>
          <div className="public-wedding-map">
            {hasMap ? (
              <iframe
                title={`${labels.theDay}: ${wedding.venueAddress || wedding.venue}`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                src={wedding.mapUrl || `https://www.google.com/maps?q=${encodeURIComponent(wedding.venueAddress || wedding.venue)}&output=embed`}
              />
            ) : (
              <div className="public-wedding-map-empty" role="status">
                <strong>{labels.locationPending}</strong>
                <span>{wedding.directionsUrl ? labels.mapFallback : labels.detailsSoon}</span>
              </div>
            )}
          </div>
        </section>
        {timeline.length ? (
          <section className="public-wedding-section">
            <p className="public-wedding-label">{labels.programme}</p>
            <div className="public-wedding-list">
              {timeline.map((item, index) => (
                <div key={`${index}-${String(item.data?.name ?? item.data?.title ?? "event")}`}>
                  <strong>{String(item.data?.time ?? "")}</strong>
                  <span>{String(item.data?.name ?? item.data?.title ?? labels.moment)}</span>
                  <small>{String(item.data?.location ?? item.data?.description ?? "")}</small>
                </div>
              ))}
            </div>
            <small className="public-wedding-translation-note">{labels.programmeFallback}</small>
          </section>
        ) : null}
        <section className="public-wedding-rsvp">
          <p className="public-wedding-label">{labels.hope}</p>
          <h2>{labels.cannotWaitTogether}</h2>
          <p>{labels.secureRsvp}</p>
        </section>
      </div>
      <footer className="public-wedding-footer">
        {labels.madeWith} <Link href="/">{"Yes Planner"}</Link>
      </footer>
    </main>
  );
}

function formatWeddingDate(value: string, language: Language) {
  if (!value) return language === "fr" ? "Date à confirmer" : "Date to be announced";
  return new Intl.DateTimeFormat(language === "fr" ? "fr-ZA" : "en-ZA", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}
