"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { EntityDialog, type EntityFormValue } from "@/components/forms/EntityDialog";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { Pagination } from "@/components/ui/Pagination";
import { WorkspaceSkeleton } from "@/components/ui/WorkspaceSkeleton";
import { WorkspaceExportActions } from "@/components/weddings/WorkspaceExportActions";
import { useWorkspaceCollection } from "@/hooks/useWorkspaceCollection";
import { useConfirmation } from "@/hooks/useConfirmation";
import { budgetCategories } from "@/lib/demo-data";
import { apiRequest } from "@/lib/api/client";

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
  const { currency, displayMoney, displayStoredMoney } = useCurrency();
  const { items, create, update, remove, page, setPage, pagination, loading, error, retry } =
    useWorkspaceCollection<BudgetCategory>("budget", seed);
  const confirmation = useConfirmation();
  const [editing, setEditing] = useState<BudgetCategory | null>(null);
  const [open, setOpen] = useState(false);
  const [estimatedBudgetMinor, setEstimatedBudgetMinor] = useState<number | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileRequestVersion, setProfileRequestVersion] = useState(0);
  const fallbackBudgetMinor = seed.reduce((sum, item) => sum + item.budgetMinor, 0);

  useEffect(() => {
    if ((process.env.NEXT_PUBLIC_DATA_SOURCE ?? "api") === "demo") {
      setEstimatedBudgetMinor(fallbackBudgetMinor);
      setProfileLoading(false);
      setProfileError(null);
      return;
    }
    setProfileLoading(true);
    setProfileError(null);
    void apiRequest<{ budgetMinor?: number }>("/api/v1/wedding-profile")
      .then((profile) => {
        setEstimatedBudgetMinor(typeof profile.budgetMinor === "number" ? profile.budgetMinor : 0);
      })
      .catch((requestError: Error) => {
        setEstimatedBudgetMinor(null);
        setProfileError(requestError.message);
      })
      .finally(() => setProfileLoading(false));
  }, [fallbackBudgetMinor, profileRequestVersion]);

  const total = items.reduce((sum, item) => sum + item.budgetMinor, 0);
  const committed = items.reduce((sum, item) => sum + item.amountMinor, 0);
  const weddingBudget = estimatedBudgetMinor ?? total;
  const plannedCategories = total;
  const allocated = weddingBudget ? Math.round((committed / weddingBudget) * 100) : 0;
  const retryBudget = () => {
    retry();
    setProfileRequestVersion((value) => value + 1);
  };
  const fields = [
    { name: "name", label: "Budget item", required: true },
    {
      name: "amount",
      label: `Committed amount (${currency})`,
      type: "number" as const,
      required: true,
      min: 0,
      step: "0.01",
    },
    {
      name: "budget",
      label: `Planned budget (${currency})`,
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
    const input = {
      name: String(values.name),
      amountMinor: Math.round(Number(values.amount) * 100),
      budgetMinor: Math.round(Number(values.budget) * 100),
      currency,
      color: String(values.color || "#8d4656"),
    };
    if (editing) await update({ ...input, id: editing.id });
    else await create(input);
  }

  if (error || profileError) {
    return (
      <section className="panel budget-retry-state" role="alert">
        <p className="eyebrow">{text("Budget unavailable")}</p>
        <h3>{text("We could not load your budget yet.")}</h3>
        <p>{text("Check your connection and try again.")}</p>
        <button className="button button-primary" onClick={retryBudget} type="button">
          {text("Try again")}
        </button>
      </section>
    );
  }

  return loading || profileLoading ? (
    <WorkspaceSkeleton variant="budget" />
  ) : (
    <>
      <section className="budget-summary-card">
        <div>
          <p className="eyebrow light">{text("Total wedding budget")}</p>
          <strong>{displayMoney(weddingBudget)}</strong>
          <span className="budget-summary-breakdown">
            {text("committed")}: {displayMoney(committed)} · {text("remaining")}: {displayMoney(weddingBudget - committed)} ·{" "}
            {text("planned in categories")}: {plannedCategories ? displayMoney(plannedCategories) : text("No plan")}
          </span>
        </div>
        <div className="budget-donut">
          <span>
            <b>{allocated}%</b>
            {text("committed")}
          </span>
        </div>
        <p className="budget-commitment-text">
          <b>{allocated}%</b> {text("committed")}
        </p>
      </section>
      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">{text("Budget items")}</p>
            <h3>{text("Planned versus committed")}</h3>
          </div>
          <div className="budget-panel-actions">
            <button
              className="button button-primary"
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              <Plus size={15} /> {text("Add budget item")}
            </button>
            <WorkspaceExportActions section="budget" mobileCollapsible />
          </div>
        </div>
        <div className="budget-bars">
          {items.map((item) => (
            <div className="budget-row" key={item.id}>
              <b>{text(item.name)}</b>
              <small className="budget-row-values">
                <span>
                  {text("committed")}: {displayStoredMoney(item.amountMinor, item.currency ?? currency)}
                </span>
                <span>
                  {text("planned")}: {item.budgetMinor ? displayStoredMoney(item.budgetMinor, item.currency ?? currency) : text("No plan")}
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
        <Pagination
          page={page}
          pageSize={pagination.pageSize}
          total={pagination.totalItems}
          onChange={setPage}
        />
      </section>
      <EntityDialog
        open={open}
        title={editing ? "Edit budget item" : "Add budget item"}
        fields={fields}
        initialValues={
          editing
            ? {
                ...editing,
                amount: editing.amountMinor / 100,
                budget: editing.budgetMinor / 100,
              }
            : { color: "#8d4656", amount: 0, budget: 0 }
        }
        submitLabel={editing ? "Save changes" : "Add budget item"}
        onClose={() => setOpen(false)}
        onSave={save}
      />
      {confirmation.dialog}
    </>
  );
}
