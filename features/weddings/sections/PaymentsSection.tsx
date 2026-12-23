"use client";
// Purpose: implements features/weddings/sections/PaymentsSection.tsx for the Yes Planner web application.

import { useWorkspaceMoneySummary } from "@/hooks/useWorkspaceMoneySummary";
import { workspaceMoneyTotals } from "@/lib/workspace-money";
import { currencyLabel, supportedCurrency } from "@/lib/currency";
import { Download, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  EntityDialog,
  type EntityField,
  type EntityFormValue,
} from "@/components/forms/EntityDialog";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { StatusPill } from "@/components/ui/StatusPill";
import { MetricGrid } from "@/features/weddings/MetricGrid";
import { useWorkspaceCollection } from "@/hooks/useWorkspaceCollection";
import { getInitials } from "@/lib/initials";
import { useConnectedVendors } from "@/hooks/useConnectedVendors";
import { Pagination } from "@/components/ui/Pagination";
import { WorkspaceLoadNotice } from "@/components/ui/WorkspaceLoadNotice";
import { useConfirmation } from "@/hooks/useConfirmation";

type Payment = {
  id: string | number;
  vendor: string;
  reference: string;
  amountMinor: number;
  currency?: "USD" | "ZAR";
  due: string;
  status: string;
};
const seed: Payment[] = [
  {
    id: 1,
    vendor: "Shepstone Gardens",
    reference: "INV-1042",
    amountMinor: 6200000,
    due: "24 Sep",
    status: "Due soon",
  },
  {
    id: 2,
    vendor: "Lumen & Lace",
    reference: "INV-0811",
    amountMinor: 1400000,
    due: "01 Oct",
    status: "Scheduled",
  },
  {
    id: 3,
    vendor: "Olive & Oak",
    reference: "INV-003",
    amountMinor: 4825000,
    due: "04 Sep",
    status: "Paid",
  },
];
export function PaymentsSection() {
  const { text } = useLanguage();
  const { currency, displayStoredMoney } = useCurrency();
  const { items, create, update, remove, page, setPage, pagination, loading, error, retry } =
    useWorkspaceCollection<Payment>("payments", seed);
  const connectedVendors = useConnectedVendors();
  const confirmation = useConfirmation();
  const [editing, setEditing] = useState<Payment | null>(null);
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
    { name: "reference", label: "Invoice reference", required: true },
    { name: "amount", label: "Amount", type: "number", required: true, min: 0, step: "0.01" },
    { name: "due", label: "Due date", type: "date" as const, required: true },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: ["Due soon", "Scheduled", "Paid", "Overdue"],
      required: true,
    },
  ];
  const ready = !loading && !error;

  async function save(values: Record<string, EntityFormValue>) {
    if (!ready) throw new Error(text("Try again"));
    const input = {
      vendor: String(values.vendor),
      reference: String(values.reference),
      amountMinor: Math.round(Number(values.amount) * 100),
      currency: supportedCurrency(values.currency) ?? editing?.currency ?? currency,
      due: String(values.due),
      status: String(values.status),
    };
    if (editing) await update({ ...input, id: editing.id });
    else await create(input);
  }
  function exportCsv() {
    const rows = [
      ["Vendor", "Reference", "Amount", "Currency", "Due", "Status"],
      ...items.map((item) => [
        item.vendor,
        item.reference,
        (item.amountMinor / 100).toFixed(2),
        item.currency ?? "",
        item.due,
        item.status,
      ]),
    ];
    const blob = new Blob(
      [
        rows
          .map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","))
          .join("\n"),
      ],
      { type: "text/csv" },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "yes-planner-payments.csv";
    link.click();
    URL.revokeObjectURL(url);
  }
  const {
    summary,
    demo,
    loading: totalsLoading,
    error: totalsError,
  } = useWorkspaceMoneySummary("payments", items);
  const paid = demo
    ? workspaceMoneyTotals(
        items
          .filter((item) => item.status === "Paid")
          .map((item) => ({ ...item, currency: item.currency ?? currency })),
      )
    : (summary?.totals ?? []);
  const paidLabel =
    totalsLoading || totalsError
      ? "—"
      : paid.length
        ? paid
            .map((total) =>
              total.currency
                ? displayStoredMoney(total.committed, total.currency)
                : `${displayStoredMoney(total.committed)} (${text("Unspecified currency")})`,
            )
            .join(" · ")
        : displayStoredMoney(0, currency);
  return (
    <>
      <WorkspaceLoadNotice loading={loading} error={error} onRetry={retry} />
      <MetricGrid
        items={[
          {
            label: "Paid",
            value: ready ? paidLabel : "—",
            detail: totalsError ? "Totals unavailable" : "Recorded payments",
            tone: "sage",
          },
          {
            label: "Due soon",
            value: ready ? String(items.filter((item) => item.status === "Due soon").length) : "—",
            detail: "Invoices requiring action",
            tone: "gold",
          },
          {
            label: "Upcoming",
            value: ready ? String(items.filter((item) => item.status === "Scheduled").length) : "—",
            detail: "Scheduled payments",
            tone: "blue",
          },
          {
            label: "Overdue",
            value: ready ? String(items.filter((item) => item.status === "Overdue").length) : "—",
            detail: "Needs attention",
            tone: "rose",
          },
        ]}
      />
      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">{text("Payment schedule")}</p>
            <h3>{text("Invoices and balances")}</h3>
          </div>
          <div className="flex gap-2">
            <button className="button button-secondary" disabled={!ready} onClick={exportCsv}>
              <Download size={14} /> {text("Export")}
            </button>
            <button
              className="button button-primary"
              disabled={!ready}
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              <Plus size={14} /> {text("Add payment")}
            </button>
          </div>
        </div>
        <div className="invoice-list">
          {ready && items.map((payment) => (
            <div key={payment.id}>
              <span className="invoice-mark">{getInitials(payment.vendor)}</span>
              <p>
                <strong>{payment.vendor}</strong>
                <small>{payment.reference}</small>
              </p>
              <b>
                {displayStoredMoney(
                  payment.amountMinor,
                  payment.currency ?? (demo ? currency : undefined),
                )}
                <small>
                  {text("Due")} {text(payment.due)}
                </small>
              </b>
              <StatusPill
                tone={
                  payment.status === "Paid"
                    ? "sage"
                    : payment.status === "Overdue"
                      ? "rose"
                      : "gold"
                }
              >
                {payment.status}
              </StatusPill>
              <span className="flex gap-1">
                <button
                  className="icon-button"
                  onClick={() => {
                    setEditing(payment);
                    setOpen(true);
                  }}
                  aria-label={`${text("Edit")} ${payment.reference}`}
                >
                  <Pencil size={13} />
                </button>
                <button
                  className="icon-button icon-button-blush"
                  onClick={() =>
                    void confirmation
                      .confirm({
                        description: `${text("Delete")} ${payment.reference}?`,
                        confirmLabel: "Delete",
                      })
                      .then((confirmed) => {
                        if (confirmed) void remove(payment.id);
                      })
                  }
                  aria-label={`${text("Delete")} ${payment.reference}`}
                >
                  <Trash2 size={13} />
                </button>
              </span>
            </div>
          ))}
        </div>
        {ready && <Pagination
          page={page}
          pageSize={pagination.pageSize}
          total={pagination.totalItems}
          onChange={setPage}
        />}
      </section>
      <EntityDialog
        open={open && ready}
        title={editing ? "Edit payment" : "Add payment"}
        fields={fields}
        initialValues={
          editing
            ? {
                ...editing,
                currency: editing.currency ?? currency,
                amount: editing.amountMinor / 100,
              }
            : { currency, status: "Scheduled", amount: 0 }
        }
        onClose={() => setOpen(false)}
        onSave={save}
      />
      {confirmation.dialog}
    </>
  );
}
