"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { apiRequest } from "@/lib/api/client";
import { countryOptions } from "@/lib/countries";
import { vendorServices } from "@/lib/vendors/services";

type Listing = {
  id: string;
  name: string;
  area?: string;
  country?: string;
  published: boolean;
  pending: boolean;
};
const endpoint = "/api/v1/admin/users/business";

export function VendorBusinessSetup({
  user,
  onClose,
  onSaved,
}: {
  user: { id: string; name: string; accountType: string };
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { language, text } = useLanguage();
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<Listing[] | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [selection, setSelection] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [verified, setVerified] = useState(false);
  const venue = user.accountType === "Venue";

  async function findListings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setSelection("");
    setVerified(false);
    try {
      const result = await apiRequest<{ items: Listing[]; truncated?: boolean }>(
        `${endpoint}?search=${encodeURIComponent(search.trim())}`,
        { cache: "no-store" },
      );
      setItems(result.items);
      setTruncated(result.truncated === true);
    } catch (error) {
      toast.error(
        text(error instanceof Error ? error.message : "Business listings could not be loaded."),
      );
    } finally {
      setLoading(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !verified || (mode === "existing" && !selection)) return;
    const form = new FormData(event.currentTarget);
    const fields =
      mode === "existing"
        ? { businessId: selection }
        : {
            businessName: form.get("businessName"),
            serviceArea: form.get("serviceArea"),
            countryCode: form.get("countryCode"),
            services: form.getAll("services"),
            published: form.get("published") === "yes",
          };
    setSaving(true);
    try {
      await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify({ userId: user.id, mode, ...fields }),
      });
      toast.success(text("Business linked."));
      await onSaved();
    } catch (error) {
      toast.error(
        text(error instanceof Error ? error.message : "The business could not be linked."),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title="Set up marketplace business"
      description="Use verified business details. Do not publish sign-in information."
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <div className="grid gap-4">
        <strong>{user.name}</strong>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={mode === "existing" ? "primary" : "secondary"}
            onClick={() => {
              setMode("existing");
              setVerified(false);
            }}
          >
            {text("Link existing business")}
          </Button>
          <Button
            type="button"
            variant={mode === "new" ? "primary" : "secondary"}
            onClick={() => {
              setMode("new");
              setVerified(false);
            }}
          >
            {text("Create new listing")}
          </Button>
        </div>
        {mode === "existing" && (
          <form className="flex flex-wrap items-end gap-2" onSubmit={findListings}>
            <label className="grid flex-1 gap-1">
              {text("Search businesses")}
              <input
                required
                minLength={2}
                maxLength={100}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <Button type="submit" disabled={loading}>
              {text("Search")}
            </Button>
          </form>
        )}
        <form key={mode} className="grid gap-4" onSubmit={save}>
          {mode === "existing" ? (
            <>
              {items?.length ? (
                <label className="grid gap-1">
                  {text("Business listing")}
                  <select
                    required
                    value={selection}
                    onChange={(event) => {
                      setSelection(event.target.value);
                      setVerified(false);
                    }}
                  >
                    <option value="">{text("Select a business")}</option>
                    {items.map((item) => (
                      <option disabled={item.pending} key={item.id} value={item.id}>
                        {[
                          item.name,
                          item.area,
                          item.country,
                          text(
                            item.pending
                              ? "Claim pending"
                              : item.published
                                ? "Published"
                                : "Not published",
                          ),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                items && <p>{text("No unlinked businesses found.")}</p>
              )}
              {truncated && <p>{text("Refine your search to see more specific results.")}</p>}
              <p className="text-sm text-yes-muted">
                {text("Linking preserves the listing’s current marketplace visibility.")}
              </p>
            </>
          ) : (
            <>
              <label className="grid gap-1">
                {text("Business name")}
                <input name="businessName" required minLength={2} maxLength={160} />
              </label>
              <label className="grid gap-1">
                {text("Service area")}
                <input name="serviceArea" required minLength={2} maxLength={180} />
              </label>
              <label className="grid gap-1">
                {text("Country")}
                <select required name="countryCode" defaultValue="">
                  <option value="">{text("Select a country")}</option>
                  {countryOptions(language).map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1">
                {text("Services")}
                <select multiple required name="services" defaultValue={venue ? ["Venue"] : []}>
                  {vendorServices
                    .filter((service) =>
                      venue ? service !== "Wedding planning" : service !== "Venue",
                    )
                    .map((service) => (
                      <option value={service} key={service}>
                        {text(service)}
                      </option>
                    ))}
                </select>
              </label>
              <label className="grid gap-1">
                {text("Marketplace visibility")}
                <select name="published" required defaultValue="">
                  <option value="">{text("Choose visibility")}</option>
                  <option value="yes">{text("Publish now")}</option>
                  <option value="no">{text("Keep unpublished")}</option>
                </select>
              </label>
            </>
          )}
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              required
              checked={verified}
              onChange={(event) => setVerified(event.target.checked)}
            />
            {text("I verified that this account represents this business.")}
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
              {text("Cancel")}
            </Button>
            <Button
              type="submit"
              disabled={saving || !verified || (mode === "existing" && !selection)}
            >
              {text(mode === "existing" ? "Link business" : "Create and link business")}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
