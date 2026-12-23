"use client";
// Purpose: implements features/weddings/sections/FoodSection.tsx for the Yes Planner web application.

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { EntityDialog, type EntityFormValue } from "@/components/forms/EntityDialog";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useWorkspaceCollection } from "@/hooks/useWorkspaceCollection";
import { Pagination } from "@/components/ui/Pagination";
import { WorkspaceLoadNotice } from "@/components/ui/WorkspaceLoadNotice";

type Menu = { id: string | number; name: string; starter: string; main: string; dessert: string };
const fields = [
  { name: "name", label: "Meal option name", required: true },
  { name: "starter", label: "Starter", type: "textarea" as const },
  { name: "main", label: "Main course", type: "textarea" as const },
  { name: "dessert", label: "Dessert", type: "textarea" as const },
];

export function FoodSection() {
  const { text } = useLanguage();
  const { items, create, update, remove, page, setPage, pagination, loading, error, retry } =
    useWorkspaceCollection<Menu>("food-drinks", []);
  const { items: guests, loading: guestsLoading, error: guestsError } = useWorkspaceCollection<{ id: string | number; meal: string }>(
    "guests",
    [],
  );
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Menu | null>(null);

  const ready = !loading && !error;

  async function save(values: Record<string, EntityFormValue>) {
    if (!ready) throw new Error(text("Try again"));
    const input = values as unknown as Omit<Menu, "id">;
    if (editing) await update({ ...input, id: editing.id });
    else await create(input);
  }

  return (
    <section className="section-stack">
      <WorkspaceLoadNotice loading={loading} error={error} onRetry={retry} />
      <div className="flex justify-end">
        <button
          className="button button-primary"
          disabled={!ready}
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus size={14} /> {text("Add meal option")}
        </button>
      </div>
      {!ready ? null : items.length ? (
        items.map((menu) => (
          <article className="panel menu-card" key={menu.id}>
            <div className="panel-header">
              <div>
                <p className="eyebrow">{text("Meal option")}</p>
                <h3>{text(menu.name)}</h3>
                <small>
                  {guestsLoading || guestsError ? "—" : guests.filter((guest) => guest.meal === menu.name).length} {text("guests")}
                </small>
              </div>
              <span className="flex gap-2">
                <button
                  className="button button-secondary"
                  onClick={() => {
                    setEditing(menu);
                    setOpen(true);
                  }}
                >
                  <Pencil size={14} /> {text("Edit")}
                </button>
                <button
                  className="icon-button icon-button-blush"
                  aria-label={`${text("Delete")} ${menu.name}`}
                  onClick={() => void remove(menu.id)}
                >
                  <Trash2 size={14} />
                </button>
              </span>
            </div>
            <div className="menu-course">
              <span>{text("Starter")}</span>
              <strong>{text(menu.starter)}</strong>
            </div>
            <div className="menu-course">
              <span>{text("Main")}</span>
              <strong>{text(menu.main)}</strong>
            </div>
            <div className="menu-course">
              <span>{text("Dessert")}</span>
              <strong>{text(menu.dessert)}</strong>
            </div>
          </article>
        ))
      ) : (
        <article className="panel empty-state">
          <h3>{text("No meal options yet")}</h3>
          <p>{text("Add the meal choices guests can select from their invitation.")}</p>
        </article>
      )}
      {ready && <Pagination
        page={page}
        pageSize={pagination.pageSize}
        total={pagination.totalItems}
        onChange={setPage}
      />}
      <EntityDialog
        open={open && ready}
        title={editing ? "Edit meal option" : "Add meal option"}
        fields={fields}
        initialValues={editing ?? {}}
        onClose={() => setOpen(false)}
        onSave={save}
      />
    </section>
  );
}
