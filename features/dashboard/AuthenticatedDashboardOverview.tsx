"use client";
// Purpose: implements features/dashboard/AuthenticatedDashboardOverview.tsx for the Yes Planner web application.

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusPill } from "@/components/ui/StatusPill";
import type { DashboardData } from "@/lib/dashboard/types";
import { daysUntil, formatDate, greetingForNow } from "@/lib/date-time";

export function AuthenticatedDashboardOverview({
  data,
  compactHeader = false,
}: {
  data: DashboardData;
  compactHeader?: boolean;
}) {
  const { language, text } = useLanguage();
  const { displayStoredMoney } = useCurrency();
  const [greeting, setGreeting] = useState("Welcome");

  useEffect(() => setGreeting(greetingForNow(language)), [language]);

  if (!data.wedding) {
    return (
      <div className="dashboard-stack">
        <PageHeader
          eyebrow={formatDate(new Date(), "dddd, D MMMM", language)}
          title={`${text(greeting)}, ${data.user.firstName}`}
          description={text("Your account is ready. Open the workspace for your role to continue.")}
        />
        <div className="alert alert-info">
          {text("Complete your role workspace to unlock its planning tools.")}
        </div>
      </div>
    );
  }

  const wedding = data.wedding;
  const daysRemaining = daysUntil(wedding.weddingDate);
  const overdueCount = data.tasks.filter((task) => isOverdueTask(task.due, task.complete)).length;
  // The profile stores exact values; range keys are only onboarding compatibility data.
  const budgetLabel = wedding.budgetMinor
    ? displayStoredMoney(wedding.budgetMinor, wedding.budgetCurrency)
    : "—";
  const guestLabel = String(wedding.estimatedGuests);

  return (
    <div
      className={`dashboard-stack ${compactHeader ? "dashboard-overview-compact" : "dashboard-overview"}`}
    >
      {!compactHeader && (
        <>
          <PageHeader
            eyebrow={formatDate(new Date(), "dddd, D MMMM", language)}
            title={`${text(greeting)}, ${data.user.firstName}`}
            description={text("Here is what is happening across your wedding workspace.")}
            action={
              <div className="dashboard-overview-actions">
                <Link className="button button-primary" href={`/weddings/${wedding.weddingKey}`}>
                  {text("Open wedding")} <span>→</span>
                </Link>
                <Link
                  className="button button-secondary"
                  href={`/weddings/${wedding.weddingKey}/tasks`}
                >
                  {text(
                    overdueCount === 1
                      ? "Review 1 overdue task"
                      : overdueCount > 1
                        ? `Review ${overdueCount} overdue tasks`
                        : "Tasks",
                  )}{" "}
                  <span>→</span>
                </Link>
              </div>
            }
          />
          <section className="wedding-banner">
            <div className="banner-copy">
              <StatusPill tone="rose">{text("Your wedding")}</StatusPill>
              <h2>{wedding.displayName}</h2>
              <p className="banner-meta">
                {formatDate(wedding.weddingDate, "D MMMM YYYY", language)}
                <span> · </span>
                {wedding.venue}, {wedding.location}
              </p>
              <p className="banner-budget">
                {text("Planned budget")} : <span>{budgetLabel}</span> · <span>{guestLabel}</span>{" "}
                {text("estimated guests")}
              </p>
              {data.user.role === "Couple" && (
                <Link className="button button-secondary" href="/onboarding">
                  {text("Edit wedding details")} <span>→</span>
                </Link>
              )}
            </div>
            <div className="countdown-block">
              <span>{text("Only")}</span>
              <strong>{daysRemaining}</strong>
              <em>{text("days to go")}</em>
            </div>
          </section>
        </>
      )}

      <section className="stats-grid">
        <StatCard
          label={text("Guests attending")}
          value={String(data.counts.attendingGuests)}
          detail={`${data.counts.guests} ${text("guest records")}`}
          tone="sage"
        />
        <StatCard
          label={text("Tasks completed")}
          value={String(data.counts.completedTasks)}
          detail={`${Math.max(0, data.counts.tasks - data.counts.completedTasks)} ${text("still open")}${
            overdueCount ? ` · ${overdueCount} ${text("Overdue")}` : ""
          }`}
          tone="gold"
        />
        <StatCard
          label={text("Vendors confirmed")}
          value={String(data.counts.confirmedVendors)}
          detail={`${data.counts.vendors} ${text("vendor records")}`}
          tone="blue"
        />
        <StatCard
          label={text("Unread messages")}
          value={String(data.counts.unreadMessages)}
          detail={text(
            data.counts.unreadMessages ? "Needs your attention" : "You're all caught up",
          )}
          tone="rose"
        />
      </section>

      <section className="dashboard-grid">
        <article className="panel focus-panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">{text("Your focus")}</p>
              <h3>{text("Planning tasks")}</h3>
            </div>
            <Link className="dashboard-task-link" href={`/weddings/${wedding.weddingKey}/tasks`}>
              {text("View tasks")} →
            </Link>
          </div>
          {data.tasks.length ? (
            <div className="task-list compact">
              {data.tasks.map((task) => (
                <div
                  className={`task-row focus-task-row ${task.complete ? "complete" : ""} ${
                    isOverdueTask(task.due, task.complete) ? "overdue" : ""
                  }`}
                  key={task.id}
                >
                  <span className="check-box">{task.complete ? "✓" : ""}</span>
                  <span className="task-copy">
                    <strong>{task.title}</strong>
                    <small>{[task.category, task.assignee].filter(Boolean).join(" · ")}</small>
                  </span>
                  <span className="task-due-summary">
                    <span>{formatDate(task.due, "D MMM YYYY", language)}</span>
                    {isOverdueTask(task.due, task.complete) && (
                      <StatusPill tone="rose">{text("Overdue")}</StatusPill>
                    )}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-yes-muted">
              {text("No tasks yet. Add your first task from the wedding workspace.")}
            </p>
          )}
        </article>
        <article className="panel dashboard-vendor-panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">{text("Vendor marketplace")}</p>
              <h3>{text("Build your wedding team")}</h3>
            </div>
          </div>
          <p className="mt-2 text-sm text-yes-muted">
            {text(
              "Browse vendors and send an in-app request to link them to your planning workspace.",
            )}
          </p>
          <div className="dashboard-vendor-actions flex gap-2 mt-3">
            <Link className="button button-secondary" href="/marketplace">
              {text("Browse vendors")}
            </Link>
            <Link className="button button-secondary" href="/messages">
              {text("Open messages")}
            </Link>
          </div>
        </article>
      </section>
    </div>
  );
}

function isOverdueTask(due: string, complete: boolean) {
  if (complete || !/^\d{4}-\d{2}-\d{2}$/.test(due)) return false;
  const now = new Date();
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
  return due < today;
}
