"use client";

import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { apiRequest } from "@/lib/api/client";

type Preference = { enabled: boolean; language: "en" | "fr" | null };
const path = "/api/v1/me/release-updates";

export function ReleaseUpdatePreference() {
  const { language, t } = useLanguage();
  const fr = language === "fr";
  const [preference, setPreference] = useState<Preference | null>(null);
  const [loadingError, setLoadingError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    apiRequest<Preference>(path, { signal: abort.signal })
      .then(setPreference)
      .catch(() => {
        if (!abort.signal.aborted) setLoadingError(true);
      });
    return () => abort.abort();
  }, [reload]);

  async function save(update: Preference) {
    setSaving(true);
    const next = { ...update, language: update.language ?? language };
    try {
      await apiRequest(path, { method: "PATCH", body: JSON.stringify(next) });
      setPreference(next);
    } catch {
      toast.error(
        fr ? "Impossible d’enregistrer cette préférence." : "Could not save this preference.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loadingError) {
    return (
      <button
        type="button"
        className="button button-secondary"
        onClick={() => {
          setLoadingError(false);
          setReload((attempt) => attempt + 1);
        }}
      >
        {fr ? "Recharger les préférences d’e-mails" : "Reload release email preferences"}
      </button>
    );
  }

  return (
    <div className="settings-preference-list">
      <label className="settings-checkbox-row">
        <span className="settings-row-copy">
          <span className="settings-row-icon" aria-hidden="true">
            <Mail size={16} />
          </span>
          <span>
            <strong>{fr ? "Nouveautés de Yes Planner" : "Yes Planner release updates"}</strong>
            <small>
              {fr
                ? "Recevez un e-mail sur les nouveautés à chaque version annoncée."
                : "Get an email about what changed in each announced release."}
            </small>
          </span>
        </span>
        <input
          type="checkbox"
          className="settings-checkbox size-4"
          disabled={!preference || saving}
          checked={preference?.enabled ?? false}
          onChange={(event) =>
            void save({ enabled: event.target.checked, language: preference?.language ?? null })
          }
        />
      </label>
      {preference?.enabled && (
        <label className="settings-checkbox-row">
          <span>{fr ? "Langue des e-mails de nouveautés" : "Release email language"}</span>
          <select
            value={preference.language ?? language}
            disabled={saving}
            onChange={(event) =>
              void save({ enabled: true, language: event.target.value === "fr" ? "fr" : "en" })
            }
          >
            <option value="en">{t("language.english")}</option>
            <option value="fr">{t("language.french")}</option>
          </select>
        </label>
      )}
    </div>
  );
}
