"use client";

import { MetricGridSkeleton } from "@/features/weddings/MetricGrid";

export function AnalyticsSkeleton({ heading = "Loading wedding analytics" }: { heading?: string }) {
  return (
    <section
      className="grid gap-4 xl:grid-cols-[1.15fr_.85fr]"
      role="status"
      aria-label={heading}
      aria-busy="true"
    >
      {["bars", "ring", "trend"].map((chart) => (
        <article
          className={chart === "trend" ? "panel min-w-0 xl:col-span-2" : "panel min-w-0"}
          key={chart}
        >
          <div className="panel-header">
            <div className="grid gap-2">
              <span className="skeleton-block h-3 w-24" />
              <span className="skeleton-block h-6 w-44 max-w-full" />
            </div>
          </div>
          <div className="grid h-72 content-center gap-4" aria-hidden="true">
            {chart === "ring" ? (
              <span className="mx-auto size-44 rounded-full border-[28px] border-yes-line" />
            ) : chart === "bars" ? (
              [75, 60, 70, 45, 40].map((width) => (
                <span className="skeleton-block h-4" style={{ width: `${width}%` }} key={width} />
              ))
            ) : (
              <span className="skeleton-block h-44 w-full rounded-lg" />
            )}
          </div>
        </article>
      ))}
    </section>
  );
}

export function SpecialistSkeleton({ variant }: { variant: "seating" | "payments" | "food" }) {
  if (variant === "food")
    return (
      <section className="section-stack">
        <div className="flex justify-end">
          <span className="skeleton-block h-10 w-40" />
        </div>
        <article className="panel menu-card">
          <div className="panel-header">
            <span className="skeleton-block h-14 w-44 max-w-full" />
            <span className="skeleton-block h-9 w-24" />
          </div>
          {Array.from({ length: 3 }, (_, index) => (
            <div className="menu-course" key={index}>
              <span className="skeleton-block h-3 w-16" />
              <strong className="skeleton-block h-5 w-36 max-w-full" />
            </div>
          ))}
        </article>
      </section>
    );
  if (variant === "payments")
    return (
      <>
        <MetricGridSkeleton announce={false} />
        <section className="panel">
          <div className="panel-header">
            <span className="skeleton-block h-12 w-48 max-w-full" />
            <div className="flex gap-2">
              <span className="skeleton-block h-10 w-20" />
              <span className="skeleton-block h-10 w-32" />
            </div>
          </div>
          <div className="invoice-list">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index}>
                <span className="skeleton-block invoice-mark" />
                <p className="grid gap-2">
                  <span className="skeleton-block h-4 w-32 max-w-full" />
                  <span className="skeleton-block h-3 w-20 max-w-full" />
                </p>
                <b className="skeleton-block h-4 w-20 max-w-full" />
                <span className="skeleton-block h-6 w-16 max-w-full" />
              </div>
            ))}
          </div>
        </section>
      </>
    );
  return (
    <>
      <div className="flex flex-wrap justify-end gap-2">
        <span className="skeleton-block h-10 w-28" />
        <span className="skeleton-block h-10 w-28" />
      </div>
      <MetricGridSkeleton announce={false} />
      <div className="seating-editor">
        <aside className="seating-guest-list panel">
          <div className="seating-panel-heading">
            <span className="skeleton-block h-10 w-32" />
          </div>
          <div className="seating-guest-items">
            {Array.from({ length: 5 }, (_, index) => (
              <span className="skeleton-block h-10 w-full" key={index} />
            ))}
          </div>
        </aside>
        <section className="seating-plan-panel panel">
          <div className="seating-panel-heading">
            <span className="skeleton-block h-10 w-44" />
          </div>
          <div className="seating-plan">
            <div className="seating-grid-lines" />
            <span className="skeleton-block absolute left-1/3 top-1/3 size-20 rounded-full" />
          </div>
        </section>
      </div>
    </>
  );
}
