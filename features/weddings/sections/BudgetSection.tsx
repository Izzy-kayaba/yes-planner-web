"use client";

import { useWorkspaceMoneySummary } from "@/hooks/useWorkspaceMoneySummary";
import { workspaceMoneyTotals } from "@/lib/workspace-money";
import { currencyLabel, supportedCurrency } from "@/lib/currency";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { EntityDialog, type EntityFormValue } from "@/components/forms/EntityDialog";
import { SmartImport } from "@/components/weddings/SmartImport";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { Pagination } from "@/components/ui/Pagination";
import { WorkspaceExportActions } from "@/components/weddings/WorkspaceExportActions";
import { useWorkspaceCollection } from "@/hooks/useWorkspaceCollection";
import { useConfirmation } from "@/hooks/useConfirmation";
import { budgetCategories } from "@/lib/demo-data";

type BudgetCategory = {
  id: string | number;
  name: string;
  amountMinor: number;
  budgetMinor: number;
  currency?: "USD" | "ZAR";
  color: string;
};
const seed = budgetCategories.map((category, index) => ({
  id: index + 1,
  name: category.name,
  amountMinor: category.amount * 100,
  budgetMinor: category.budget * 100,
  color: category.color,
}));
export function BudgetSection() {
  const { text } = useLanguage();
  const { currency, displayStoredMoney } = useCurrency();
  const { items, create, update, remove, page, setPage, pagination, loading, error, retry } =
    useWorkspaceCollection<BudgetCategory>("budget", seed);
  const confirmation = useConfirmation();
  const [editing, setEditing] = useState<BudgetCategory | null>(null);
  const [open, setOpen] = useState(false);
  const [summaryAttempt, setSummaryAttempt] = useState(0);
  const {
    summary,
    demo,
    loading: profileLoading,
    error: profileError,
  } = useWorkspaceMoneySummary("budget", items, summaryAttempt);
  const totals = demo
    ? workspaceMoneyTotals(seed.map((item) => ({ ...item, currency })))
    : (summary?.totals ?? []);
  const goal = demo
    ? { amountMinor: seed.reduce((sum, item) => sum + item.budgetMinor, 0), currency }
    : summary?.goal;
  const matchingGoal = totals.find((total) => goal && total.currency === goal.currency);
  const committedForGoal = matchingGoal?.committed ?? 0;
  const allocated = goal?.amountMinor ? Math.round((committedForGoal / goal.amountMinor) * 100) : 0;
  const busy = loading || profileLoading;
  const failed = Boolean(error || profileError);
  const ready = !busy && !failed;
  const retryBudget = () => {
    retry();
    setSummaryAttempt((value) => value + 1);
  };
  const fields = [
    {
      name: "currency",
      label: "Currency",
      type: "select" as const,
      required: true,
      options: (["ZAR", "USD"] as const).map((value) => ({ value, label: currencyLabel(value) })),
    },
    { name: "name", label: "Budget item", required: true },
    {
      name: "amount",
      label: "Committed amount",
      type: "number" as const,
      required: true,
      min: 0,
      step: "0.01",
    },
    {
      name: "budget",
      label: "Planned budget",
      type: "number" as const,
      required: true,
      min: 0,
      step: "0.01",
    },
    {
      name: "color",
      label: "Colour",
      type: "color" as const,
      options: [
        { value: "#8d4656", label: "Burgundy" },
        { value: "#71826b", label: "Sage Green" },
        { value: "#b99052", label: "Gold" },
        { value: "#74859d", label: "Dusty Blue" },
      ],
    },
  ];

  async function save(values: Record<string, EntityFormValue>) {
    if (!ready) throw new Error(text("Try again"));
    const input = {
      name: String(values.name),
      amountMinor: Math.round(Number(values.amount) * 100),
      budgetMinor: Math.round(Number(values.budget) * 100),
      currency:
        supportedCurrency(values.currency) ?? editing?.currency ?? goal?.currency ?? currency,
      color: String(values.color || "#8d4656"),
    };
    if (editing) await update({ ...input, id: editing.id });
    else await create(input);
  }

  return (
    <>
      {failed && (
      <section className="panel budget-retry-state" role="alert">
        <p className="eyebrow">{text("Budget unavailable")}</p>
        <h3>{text("We could not load your budget yet.")}</h3>
        <p>{text("Check your connection and try again.")}</p>
        <button className="button button-primary" onClick={retryBudget} type="button">
          {text("Try again")}
        </button>
      </section>
      )}
      {(!ready || goal) && (
        <section className="budget-summary-card">
          <div>
            <p className="eyebrow light">{text("Total wedding budget")}</p>
            <strong>{ready && goal ? displayStoredMoney(goal.amountMinor, goal.currency) : "—"}</strong>
            <span className="budget-summary-breakdown">
              {text("Committed")}: {ready && goal ? displayStoredMoney(committedForGoal, goal.currency) : "—"} ·{" "}
              {text("Remaining")}:{" "}
              {ready && goal ? displayStoredMoney(goal.amountMinor - committedForGoal, goal.currency) : "—"}
            </span>
          </div>
          <div className="budget-donut">
            <span>
              <b>{ready ? `${allocated}%` : "—"}</b>
              {text("Committed")}
            </span>
          </div>
          <p className="budget-commitment-text">
            <b>{ready ? `${allocated}%` : "—"}</b> {text("Committed")}
          </p>
        </section>
      )}
      {ready && totals.length > 0 && (
        <section className="panel">
          <h3>{text("Budget totals by currency")}</h3>
          <ul className="mt-3 grid gap-2">
            {totals.map((total) => (
              <li key={total.currency ?? "unlabelled"} className="flex flex-wrap gap-x-4 gap-y-1">
                <strong>{total.currency ?? text("Unspecified currency")}</strong>
                <span>
                  {text("Committed")}: {displayStoredMoney(total.committed, total.currency)}
                </span>
                <span>
                  {text("Planned")}: {displayStoredMoney(total.planned, total.currency)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">{text("Budget items")}</p>
            <h3>{text("Planned versus committed")}</h3>
          </div>
          <div className="budget-panel-actions">
            <button
              className="button button-primary"
              disabled={!ready}
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              <Plus size={15} /> {text("Add budget item")}
            </button>
          <SmartImport module="budget" disabled={!ready} onImported={retryBudget} />
            <WorkspaceExportActions section="budget" mobileCollapsible disabled={!ready} />
          </div>
        </div>
        <div className="budget-bars" aria-busy={busy}>
          {busy && <p role="status" className="text-yes-muted">{text("Loading workspace")}</p>}
          {ready && items.map((item) => (
            <div className="budget-row" key={item.id}>
              <b>{text(item.name)}</b>
              <small className="budget-row-values">
                <span>
                  {text("Committed")}:{" "}
                  {displayStoredMoney(
                    item.amountMinor,
                    item.currency ?? (demo ? currency : undefined),
                  )}
                </span>
                <span>
                  {text("Planned")}:{" "}
                  {item.budgetMinor
                    ? displayStoredMoney(
                        item.budgetMinor,
                        item.currency ?? (demo ? currency : undefined),
                      )
                    : text("No plan")}
                </span>
              </small>
              <span className="budget-row-actions">
                <button
                  className="icon-button"
                  aria-label={`${text("Edit")} ${text(item.name)}`}
                  onClick={() => {
                    setEditing(item);
                    setOpen(true);
                  }}
                >
                  <Pencil size={12} />
                </button>
                <button
                  className="icon-button icon-button-blush"
                  aria-label={`${text("Delete")} ${text(item.name)}`}
                  onClick={() =>
                    void confirmation
                      .confirm({
                        description: `${text("Delete")} ${text(item.name)}?`,
                        confirmLabel: "Delete",
                      })
                      .then((confirmed) => {
                        if (confirmed) void remove(item.id);
                      })
                  }
                >
                  <Trash2 size={12} />
                </button>
              </span>
              <div>
                <i
                  style={{
                    width: `${
                      item.budgetMinor > 0
                        ? Math.min(100, (item.amountMinor / item.budgetMinor) * 100)
                        : 0
                    }%`,
                    background: item.color,
                  }}
                />
              </div>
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
        title={editing ? "Edit budget item" : "Add budget item"}
        fields={fields}
        initialValues={
          editing
            ? {
                ...editing,
                currency: editing.currency ?? goal?.currency ?? currency,
                amount: editing.amountMinor / 100,
                budget: editing.budgetMinor / 100,
              }
            : { currency: goal?.currency ?? currency, color: "#8d4656", amount: 0, budget: 0 }
        }
        submitLabel={editing ? "Save changes" : "Add budget item"}
        onClose={() => setOpen(false)}
        onSave={save}
      />
      {confirmation.dialog}
    </>
  );
}
