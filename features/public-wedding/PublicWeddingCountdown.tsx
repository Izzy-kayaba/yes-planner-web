"use client";

import { useEffect, useState } from "react";
import type { Language } from "@/lib/i18n";

type CountdownValues = { days: number; hours: number; minutes: number; seconds: number };

export function PublicWeddingCountdown({
  weddingDate,
  language = "en",
}: {
  weddingDate: string;
  language?: Language;
}) {
  const [remaining, setRemaining] = useState<CountdownValues | null>(null);

  useEffect(() => {
    setRemaining(getRemaining(weddingDate));
    const timer = window.setInterval(() => setRemaining(getRemaining(weddingDate)), 1000);
    return () => window.clearInterval(timer);
  }, [weddingDate]);

  const labels = language === "fr"
    ? { days: "jours", hours: "heures", minutes: "minutes", seconds: "secondes" }
    : { days: "days", hours: "hours", minutes: "minutes", seconds: "seconds" };
  const parts = [
    [remaining?.days ?? 0, labels.days],
    [remaining?.hours ?? 0, labels.hours],
    [remaining?.minutes ?? 0, labels.minutes],
    [remaining?.seconds ?? 0, labels.seconds],
  ] as const;

  return (
    <div
      className="public-wedding-countdown"
      aria-label={language === "fr" ? "Compte à rebours du mariage" : "Countdown to the wedding"}
    >
      <span className="public-wedding-countdown-kicker">
        {language === "fr" ? "Jusqu’à notre célébration" : "Until we celebrate"}
      </span>
      <div className="public-wedding-countdown-grid">
        {parts.map(([amount, label]) => (
          <div className="public-wedding-countdown-unit" key={label}>
            <strong>{String(amount).padStart(2, "0")}</strong>
            <small>{label}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

function getRemaining(value: string): CountdownValues {
  const target = new Date(`${value}T12:00:00`).getTime();
  const difference = Number.isFinite(target) ? Math.max(0, target - Date.now()) : 0;
  const totalSeconds = Math.floor(difference / 1000);
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3_600),
    minutes: Math.floor((totalSeconds % 3_600) / 60),
    seconds: totalSeconds % 60,
  };
}
