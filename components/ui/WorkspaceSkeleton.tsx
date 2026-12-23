// Purpose: provides a consistent loading surface for authenticated workspace pages.
import { cn } from "@/lib/cn";
import { MetricGridSkeleton } from "@/features/weddings/MetricGrid";
import { AnalyticsSkeleton, SpecialistSkeleton } from "@/components/ui/SpecialistSkeleton";

type WorkspaceSkeletonProps = {
  className?: string;
  label?: string;
  variant:
    | "dashboard"
    | "overview"
    | "table"
    | "guests"
    | "tasks"
    | "budget"
    | "bookings"
    | "timeline"
    | "publication"
    | "vendors"
    | "seating"
    | "payments"
    | "food"
    | "reports";
  includeMetrics?: boolean;
  demoLayout?: boolean;
  columns?: number;
  rows?: number;
};

export function WorkspaceSkeleton({
  className,
  label = "Loading workspace",
  variant,
  includeMetrics = false,
  demoLayout = false,
  columns = 5,
  rows = 6,
}: WorkspaceSkeletonProps) {
  if (
    variant === "reports" ||
    variant === "seating" ||
    variant === "payments" ||
    variant === "food"
  ) {
    return (
      <div className={cn("section-stack", className)} aria-busy="true">
        {variant === "reports" ? (
          <>
            {includeMetrics && <MetricGridSkeleton announce={false} />}
            <AnalyticsSkeleton heading={label} />
          </>
        ) : (
          <>
            <span className="sr-only" role="status">
              {label}
            </span>
            <SpecialistSkeleton variant={variant} />
          </>
        )}
      </div>
    );
  }

  if (variant === "vendors" && includeMetrics) {
    return (
      <div className="section-stack">
        <MetricGridSkeleton announce={false} />
        <div className="table-toolbar">
          <span className="skeleton-block h-10 w-56 max-w-full" />
          <span className="skeleton-block h-10 w-28" />
        </div>
        <WorkspaceSkeleton variant="vendors" label={label} rows={rows} />
      </div>
    );
  }

  if (variant === "table") {
    return (
      <section
        className={cn("panel table-panel workspace-skeleton workspace-table-skeleton", className)}
        role="status"
        aria-busy="true"
        aria-label={label}
      >
        <div className="table-toolbar">
          <span className="skeleton-block h-10 w-56 max-w-full" />
          <span className="skeleton-block h-10 w-32" />
        </div>
        <div className="workspace-skeleton-table-grid">
          <div
            className="workspace-skeleton-table-row workspace-skeleton-table-head"
            data-columns={columns}
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }, (_, index) => (
              <span className="skeleton-block h-3" key={index} />
            ))}
          </div>
          {Array.from({ length: rows }, (_, row) => (
            <div
              className="workspace-skeleton-table-row"
              data-columns={columns}
              key={row}
              style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: columns }, (_, column) => (
                <span className="skeleton-block h-4" key={column} />
              ))}
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (variant === "guests") {
    return (
      <div
        className={cn("section-stack workspace-skeleton", className)}
        role="status"
        aria-busy="true"
        aria-label={label}
      >
        <MetricGridSkeleton announce={false} />
        <section className="panel table-panel guest-table-panel">
          <div className="table-toolbar">
            <span className="skeleton-block h-10 w-56 max-w-full" />
            <div className="workspace-guest-skeleton-actions">
              <span className="skeleton-block h-10 w-24" />
              <span className="skeleton-block h-10 w-28" />
              <span className="skeleton-block h-10 w-24" />
            </div>
          </div>
          <div className="table-scroll workspace-table-scroll">
            <div className="data-table">
              <div className="table-head workspace-table-head">
                {Array.from({ length: 6 }, (_, index) => (
                  <span className="skeleton-block h-3 w-12 max-w-full" key={index} />
                ))}
              </div>
              {Array.from({ length: 4 }, (_, row) => (
                <div className="table-row workspace-table-row" key={row}>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="skeleton-block size-[34px] shrink-0 rounded-full" />
                    <span className="grid min-w-0 gap-2">
                      <span className="skeleton-block h-4 w-28 max-w-full" />
                      <span className="skeleton-block h-3 w-20 max-w-full" />
                    </span>
                  </span>
                  <span className="skeleton-block h-4 w-16 max-w-full" />
                  <span className="skeleton-block h-6 w-20 max-w-full rounded-full" />
                  <span className="skeleton-block h-4 w-16 max-w-full" />
                  <span className="skeleton-block h-4 w-16 max-w-full" />
                  <span className="flex justify-center gap-1">
                    <span className="skeleton-block size-8" />
                    <span className="skeleton-block size-8" />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (variant === "tasks") {
    return (
      <section
        className={cn("panel table-panel workspace-skeleton", className)}
        role="status"
        aria-busy="true"
        aria-label={label}
      >
        <div className="table-toolbar">
          <span className="skeleton-block h-10 w-56 max-w-full" />
          <div className="flex gap-2">
            <span className="skeleton-block h-10 w-28 max-w-full" />
            <span className="skeleton-block h-10 w-28 max-w-full" />
          </div>
        </div>
        <div className="table-scroll workspace-table-scroll">
          <div className="task-list">
            <div className="table-head task-table-head workspace-table-head">
              <span className="task-column-heading">
                <span className="skeleton-block h-3 w-20" />
              </span>
              <span className="skeleton-block h-3 w-8 justify-self-center" />
              <span className="skeleton-block h-3 w-16" />
              <span className="skeleton-block h-3 w-16" />
              <span className="skeleton-block h-3 w-16" />
            </div>
            {Array.from({ length: 4 }, (_, row) => (
              <div className="task-row workspace-table-row" key={row}>
                <span className="task-copy">
                  <span className="skeleton-block h-4 w-40 max-w-full" />
                  <span className="skeleton-block h-3 w-24 max-w-full" />
                </span>
                <span className="skeleton-block size-6 rounded-md justify-self-center" />
                <span className="skeleton-block h-6 w-16 rounded-full justify-self-center" />
                <span className="task-due">
                  <span className="skeleton-block h-4 w-20" />
                </span>
                <span className="flex gap-1">
                  <span className="skeleton-block size-8" />
                  <span className="skeleton-block size-8" />
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (variant === "budget") {
    return (
      <div
        className={cn("section-stack workspace-skeleton", className)}
        role="status"
        aria-busy="true"
        aria-label={label}
      >
        <section className="budget-summary-card workspace-budget-skeleton">
          <div>
            <span className="skeleton-block h-4 w-40 max-w-full" />
            <span className="skeleton-block h-12 w-36 max-w-full" />
            <span className="skeleton-block h-4 w-64 max-w-full" />
          </div>
          <span className="budget-ring-skeleton" aria-hidden="true" />
          <p className="budget-commitment-text">
            <span className="skeleton-block h-4 w-24 mx-auto" />
          </p>
        </section>
        <section className="panel">
          <div className="panel-header">
            <div className="grid gap-2">
              <span className="skeleton-block h-3 w-28" />
              <span className="skeleton-block h-6 w-56" />
            </div>
            <div className="budget-panel-actions">
              <span className="skeleton-block h-10 w-36" />
              <span className="skeleton-block h-10 w-24" />
            </div>
          </div>
          <div className="budget-bars workspace-budget-rows">
            {Array.from({ length: 4 }, (_, index) => (
              <div className="budget-row" key={index}>
                <span className="skeleton-block h-4 w-32" />
                <span className="skeleton-block h-3 w-40" />
                <span className="skeleton-block h-7 w-16" />
                <span className="skeleton-block h-2 w-full" />
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (variant === "vendors") {
    return (
      <section
        className={cn("vendor-grid workspace-vendor-skeleton workspace-skeleton", className)}
        role="status"
        aria-busy="true"
        aria-label={label}
      >
        {Array.from({ length: rows }, (_, index) => (
          <article className="vendor-card workspace-vendor-skeleton-card" key={index}>
            <div className="vendor-cover workspace-vendor-skeleton-cover">
              <span className="skeleton-block size-10 rounded-full" />
            </div>
            <div className="vendor-card-copy">
              <div>
                <span className="skeleton-block h-3 w-24 max-w-full" />
                <span className="skeleton-block h-5 w-20 max-w-full rounded-full" />
              </div>
              <span className="skeleton-block h-6 w-40 max-w-full" />
              <span className="skeleton-block h-3 w-36 max-w-full" />
              <span className="skeleton-block h-4 w-24 max-w-full" />
              <div className="flex gap-2">
                <span className="skeleton-block h-9 w-24" />
                <span className="skeleton-block size-9 rounded-full" />
              </div>
            </div>
          </article>
        ))}
      </section>
    );
  }

  if (variant === "bookings") {
    return (
      <div
        className={cn("section-stack workspace-skeleton", className)}
        role="status"
        aria-busy="true"
        aria-label={label}
      >
        <div className="table-toolbar">
          <span className="skeleton-block h-10 w-56 max-w-full" />
          <span className="skeleton-block h-10 w-32" />
        </div>
        <section className="booking-board workspace-booking-skeleton">
          {Array.from({ length: 3 }, (_, column) => (
            <div className="booking-column" key={column}>
              <div className="booking-column-title">
                <span className="skeleton-block h-5 w-28" />
                <span className="skeleton-block size-6 rounded-full" />
              </div>
              {Array.from({ length: 2 }, (_, card) => (
                <article className="booking-card" key={card}>
                  <span className="skeleton-block h-3 w-24" />
                  <span className="skeleton-block h-5 w-36" />
                  <span className="skeleton-block h-6 w-28" />
                  <span className="skeleton-block h-3 w-44 max-w-full" />
                  <span className="skeleton-block h-9 w-20" />
                </article>
              ))}
            </div>
          ))}
        </section>
      </div>
    );
  }

  if (variant === "timeline") {
    return (
      <section
        className={cn("dashboard-grid timeline-grid workspace-skeleton", className)}
        role="status"
        aria-busy="true"
        aria-label={label}
      >
        <article className="panel">
          <div className="panel-header">
            <div className="grid gap-2">
              <span className="skeleton-block h-3 w-32" />
              <span className="skeleton-block h-6 w-40" />
            </div>
            <div className="flex gap-2">
              <span className="skeleton-block size-9 rounded-lg" />
              <span className="skeleton-block size-9 rounded-lg" />
            </div>
          </div>
          <span className="skeleton-block h-80 w-full rounded-xl" />
        </article>
        <article className="panel">
          <div className="panel-header">
            <div className="grid gap-2">
              <span className="skeleton-block h-3 w-20" />
              <span className="skeleton-block h-6 w-48" />
            </div>
            <span className="skeleton-block h-10 w-28" />
          </div>
          <div className="grid gap-5">
            {Array.from({ length: 5 }, (_, index) => (
              <div className="flex items-center gap-3" key={index}>
                <span className="skeleton-block h-3 w-12" />
                <span className="skeleton-block size-3 rounded-full" />
                <span className="grid flex-1 gap-2">
                  <span className="skeleton-block h-4 w-40 max-w-full" />
                  <span className="skeleton-block h-3 w-56 max-w-full" />
                </span>
              </div>
            ))}
          </div>
        </article>
      </section>
    );
  }

  if (variant === "publication") {
    return (
      <div
        className={cn("publication-builder publication-skeleton workspace-skeleton", className)}
        role="status"
        aria-busy="true"
        aria-label={label}
      >
        <section className="panel">
          <span className="skeleton-block h-3 w-28" />
          <span className="skeleton-block mt-3 h-9 w-80 max-w-full" />
          <span className="skeleton-block mt-3 h-4 w-full max-w-2xl" />
        </section>
        <section className="panel">
          <span className="skeleton-block h-3 w-36" />
          <span className="skeleton-block mt-3 h-7 w-72 max-w-full" />
          <div className="publication-skeleton-fields">
            <span className="skeleton-block h-24 rounded-xl" />
            <span className="skeleton-block h-24 rounded-xl" />
          </div>
        </section>
        <section className="panel">
          <span className="skeleton-block h-3 w-32" />
          <span className="skeleton-block mt-3 h-7 w-64 max-w-full" />
          <span className="skeleton-block mt-5 h-28 w-full rounded-xl" />
        </section>
      </div>
    );
  }

  if (variant === "dashboard") {
    return (
      <div
        className={cn("dashboard-stack workspace-skeleton", className)}
        role="status"
        aria-busy="true"
        aria-label={label}
      >
        <SkeletonPageHeading actions={demoLayout ? 1 : 2} />
        <section className="wedding-banner">
          <div className="banner-copy">
            <span className="skeleton-block h-7 w-28 rounded-full" />
            <span className="skeleton-block mt-5 h-10 w-72 max-w-full" />
            <span className="skeleton-block mt-3 h-4 w-80 max-w-full" />
            {demoLayout ? (
              <span className="skeleton-block mt-5 h-3 w-full max-w-xs" />
            ) : (
              <span className="skeleton-block mt-5 h-11 w-44 rounded-xl" />
            )}
          </div>
          <div className="countdown-block">
            <span className="skeleton-block h-4 w-20" />
            <span className="skeleton-block mt-2 h-16 w-20" />
            <span className="skeleton-block mt-2 h-3 w-20" />
          </div>
        </section>
        <MetricGridSkeleton announce={false} />
        <div className="dashboard-grid">
          <section className="panel">
            <span className="skeleton-block h-4 w-28" />
            <span className="skeleton-block mt-3 h-7 w-44" />
            <SkeletonPreviewRows />
          </section>
          <section className="panel">
            <span className="skeleton-block h-4 w-36" />
            <span className="skeleton-block mt-3 h-7 w-52" />
            <SkeletonPreviewRows />
          </section>
        </div>
      </div>
    );
  }

  if (variant === "overview") {
    return (
      <div
        className={cn("section-stack workspace-skeleton wedding-overview-skeleton", className)}
        role="status"
        aria-busy="true"
        aria-label={label}
      >
        {demoLayout && (
          <>
            <SkeletonPageHeading actions={1} />
            <section className="overview-hero">
              <div className="grid gap-4">
                <span className="skeleton-block h-6 w-32 rounded-full" />
                <span className="skeleton-block h-10 w-64 max-w-full" />
                <span className="skeleton-block h-4 w-80 max-w-full" />
                <span className="skeleton-block h-10 w-36" />
              </div>
              <span className="overview-ring overview-ring-skeleton" />
            </section>
          </>
        )}
        <div className="grid gap-5">
          <MetricGridSkeleton announce={false} />
          <div className="dashboard-grid">
            <section className="panel">
              <span className="skeleton-block h-4 w-28" />
              <span className="skeleton-block mt-3 h-7 w-44" />
              <SkeletonPreviewRows />
            </section>
            <section className="panel">
              <span className="skeleton-block h-4 w-32" />
              <span className="skeleton-block mt-3 h-7 w-52" />
              <SkeletonPreviewRows />
            </section>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

function SkeletonPageHeading({ actions }: { actions: number }) {
  return (
    <div className="flex min-w-0 max-w-full flex-wrap items-end justify-between gap-6 max-sm:flex-col max-sm:items-start">
      <div className="w-full max-w-xl min-w-0">
        <span className="skeleton-block mb-2.5 h-5 w-36" />
        <span className="skeleton-block mb-2 h-[clamp(2.3rem,4.2vw,3.2rem)] w-72 max-w-full" />
        <span className="skeleton-block h-5 w-full max-w-sm" />
      </div>
      <div className="dashboard-overview-actions max-sm:w-full">
        {Array.from({ length: actions }, (_, index) => (
          <span className="skeleton-block h-10 w-32 max-w-full" key={index} />
        ))}
      </div>
    </div>
  );
}

function SkeletonPreviewRows() {
  return (
    <div className="mt-4 grid gap-2">
      {Array.from({ length: 3 }, (_, index) => (
        <div className="flex items-center gap-3 py-2" key={index}>
          <span className="skeleton-block size-8 shrink-0 rounded-lg" />
          <span className="skeleton-block h-4 w-48 max-w-full" />
        </div>
      ))}
    </div>
  );
}
