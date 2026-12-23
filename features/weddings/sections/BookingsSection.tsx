"use client";
// Purpose: implements features/weddings/sections/BookingsSection.tsx for the Yes Planner web application.

import { currencyLabel, supportedCurrency } from "@/lib/currency";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  EntityDialog,
  type EntityField,
  type EntityFormValue,
} from "@/components/forms/EntityDialog";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { SearchField } from "@/components/forms/SearchField";
import { Pagination } from "@/components/ui/Pagination";
import { WorkspaceLoadNotice } from "@/components/ui/WorkspaceLoadNotice";
import { useWorkspaceCollection } from "@/hooks/useWorkspaceCollection";
import { useConnectedVendors } from "@/hooks/useConnectedVendors";
import { useConfirmation } from "@/hooks/useConfirmation";

type Booking = {
  id: string | number;
  vendor: string;
  service: string;
  amountMinor: number;
  currency?: "USD" | "ZAR";
  status: string;
  next: string;
};
const seed: Booking[] = [
  {
    id: 1,
    vendor: "Lumen & Lace",
    service: "Photography",
    amountMinor: 2800000,
    status: "Confirmed",
    next: "Balance due 01 Oct",
  },
  {
    id: 2,
    vendor: "Petal Theory",
    service: "Florals & décor",
    amountMinor: 4400000,
    status: "Quote received",
    next: "Respond by 16 Sep",
  },
  {
    id: 3,
    vendor: "City Classic Cars",
    service: "Transport",
    amountMinor: 980000,
    status: "Pending",
    next: "Awaiting vendor reply",
  },
];
export function BookingsSection() {
  const { text } = useLanguage();
  const { currency, displayStoredMoney } = useCurrency();
  const { items, create, update, remove, page, setPage, pagination, loading, error, retry } =
    useWorkspaceCollection<Booking>("bookings", seed);
  const connectedVendors = useConnectedVendors();
  const confirmation = useConfirmation();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Booking | null>(null);
  const [open, setOpen] = useState(false);
  const fields: EntityField[] = [
    {
      name: "currency",
      label: "Currency",
      type: "select" as const,
      required: true,
      options: (["ZAR", "USD"] as const).map((value) => ({ value, label: currencyLabel(value) })),
    },
    {
      name: "vendor",
      label: "Vendor",
      type: "select",
      options: connectedVendors.map((vendor) => ({ value: vendor.name, label: vendor.name })),
      required: true,
    },
    { name: "service", label: "Service", required: true },
    { name: "amount", label: "Amount", type: "number", required: true, min: 0, step: "0.01" },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: ["Pending", "Quote received", "Confirmed"],
      required: true,
    },
    { name: "next", label: "Next action", required: true },
  ];
  const ready = !loading && !error;

  async function save(values: Record<string, EntityFormValue>) {
    if (!ready) throw new Error(text("Try again"));
    const input = {
      vendor: String(values.vendor),
      service: String(values.service),
      amountMinor: Math.round(Number(values.amount) * 100),
      currency: supportedCurrency(values.currency) ?? editing?.currency ?? currency,
      status: String(values.status),
      next: String(values.next),
    };
    if (editing) await update({ ...input, id: editing.id });
    else await create(input);
  }
  const shown = items.filter((booking) =>
    `${booking.vendor} ${booking.service}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <WorkspaceLoadNotice loading={loading} error={error} onRetry={retry} />
      <div className="table-toolbar">
        <SearchField value={query} onChange={setQuery} placeholder="Search bookings" />
        <button
          className="button button-primary"
          disabled={!ready}
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus size={15} /> {text("Add request")}
        </button>
      </div>
      <section className="booking-board">
        {["Pending", "Quote received", "Confirmed"].map((column) => (
          <div className="booking-column" key={column}>
            <div className="booking-column-title">
              <h3>{text(column)}</h3>
              <span>{ready ? shown.filter((item) => item.status === column).length : "—"}</span>
            </div>
            {ready && shown
              .filter((item) => item.status === column)
              .map((booking) => (
                <article className="booking-card" key={booking.id}>
                  <p>{text(booking.service)}</p>
                  <h4>{booking.vendor}</h4>
                  <strong>{displayStoredMoney(booking.amountMinor, booking.currency)}</strong>
                  <span>{text(booking.next)}</span>
                  <div className="flex gap-2">
                    <button
                      className="button button-secondary"
                      onClick={() => {
                        setEditing(booking);
                        setOpen(true);
                      }}
                    >
                      <Pencil size={13} /> {text("Edit")}
                    </button>
                    <button
                      className="icon-button icon-button-blush"
                      onClick={() =>
                        void confirmation
                          .confirm({
                            description: `${text("Delete booking with")} ${booking.vendor}?`,
                            confirmLabel: "Delete",
                          })
                          .then((confirmed) => {
                            if (confirmed) void remove(booking.id);
                          })
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </article>
              ))}
          </div>
        ))}
      </section>
      {ready && <Pagination
        page={page}
        pageSize={pagination.pageSize}
        total={pagination.totalItems}
        onChange={setPage}
      />}
      <EntityDialog
        open={open && ready}
        title={editing ? "Edit booking" : "Add booking request"}
        fields={fields}
        initialValues={
          editing
            ? {
                ...editing,
                currency: editing.currency ?? currency,
                amount: editing.amountMinor / 100,
              }
            : { currency, status: "Pending", amount: 0 }
        }
        onClose={() => setOpen(false)}
        onSave={save}
      />
      {confirmation.dialog}
    </>
  );
}
