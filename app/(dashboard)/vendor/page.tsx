// Purpose: implements app/(dashboard)/vendor/page.tsx for the Yes Planner web application.
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { ensureVendorAccountListing, vendorAccountCountry } from "@/lib/vendors/account-listing";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusPill } from "@/components/ui/StatusPill";
import { getTextTranslator } from "@/lib/i18n-server";
import { requirePageRole } from "@/lib/auth/session";
import { ensureMongoIndexes, mongoDb } from "@/lib/mongodb";
import { VendorWorkspace, type VendorRequestValue } from "@/features/vendors/VendorWorkspace";
import { YesSelect } from "@/components/ui/YesSelect";
import { paginatedResult, parsePagination } from "@/lib/api/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const text = await getTextTranslator();
  return { title: text("Vendor portal") };
}

export default async function VendorPage({
  searchParams,
}: {
  searchParams: Promise<{ requestsPage?: string; claimSubmission?: string }>;
}) {
  const demoMode = (process.env.NEXT_PUBLIC_DATA_SOURCE ?? "api") === "demo";
  if (!demoMode) {
    const session = await requirePageRole(["Vendor", "Venue"]);
    if (session.user.role === "Vendor" && !session.user.emailVerified)
      redirect("/check-vendor-email");
    await ensureMongoIndexes();
    const params = await searchParams;
    const pagination =
      parsePagination(new URLSearchParams({ page: params.requestsPage ?? "1", pageSize: "25" })) ??
      parsePagination(new URLSearchParams())!;
    const requestFilter = { vendorUserId: session.user.id, status: "Pending" };
    let [profile, pendingClaim, totalRequests, requests] = await Promise.all([
      mongoDb.collection("vendorProfiles").findOne({ ownerUserId: session.user.id }),
      mongoDb
        .collection("vendorClaims")
        .findOne(
          { claimantUserId: session.user.id, status: "Pending" },
          { projection: { businessName: 1, createdAt: 1 } },
        ),
      mongoDb.collection("vendorRequests").countDocuments(requestFilter),
      mongoDb
        .collection("vendorRequests")
        .find(requestFilter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(pagination.skip)
        .limit(pagination.pageSize)
        .toArray(),
    ]);
    if (!profile && session.user.role === "Vendor") {
      const user = await mongoDb
        .collection("user")
        .findOne(
          { email: session.user.email },
          { projection: { publicBusinessName: 1, phoneNumber: 1 } },
        );
      if (typeof user?.publicBusinessName === "string" && user.publicBusinessName.length >= 2) {
        const request = new Request("http://localhost", { headers: await headers() });
        await ensureVendorAccountListing(
          session.user.id,
          user.publicBusinessName,
          vendorAccountCountry(request, String(user.phoneNumber ?? "")),
        );
        profile = await mongoDb
          .collection("vendorProfiles")
          .findOne({ ownerUserId: session.user.id });
      }
    }
    if (!profile) {
      if (!pendingClaim)
        redirect(session.user.role === "Vendor" ? "/complete-profile" : "/onboarding");
      const text = await getTextTranslator();
      return (
        <div className="section-stack">
          <PageHeader
            eyebrow={text("Vendor workspace")}
            title={text("Your business claim is under review")}
            description={text(
              "The marketplace listing remains visible to couples while the ownership request is reviewed.",
            )}
          />
          <section className="panel section-stack">
            <div>
              <p className="eyebrow">{text("Claim submitted")}</p>
              <h2>{String(pendingClaim.businessName ?? text("Existing business listing"))}</h2>
              <p className="text-yes-muted">
                {text(
                  "You can continue once an administrator verifies the business details and approves management access.",
                )}
              </p>
            </div>
            <Link className="button button-secondary" href="/onboarding">
              {text("Review business details")}
            </Link>
          </section>
        </div>
      );
    }
    // A verified starter card can already be visible; onboarding fills in the details without republishing it.
    if (
      session.user.role === "Vendor" &&
      !pendingClaim &&
      profile.accountGenerated === true &&
      (!Array.isArray(profile.services) || profile.services.length === 0)
    )
      redirect("/onboarding");
    const collaborations = await mongoDb
      .collection("weddingCollaborators")
      .find({ userId: session.user.id, status: "Active" })
      .project<{ weddingKey: string; weddingOwnerUserId: string }>({
        weddingKey: 1,
        weddingOwnerUserId: 1,
      })
      .toArray();
    const weddings = collaborations.length
      ? await mongoDb
          .collection("weddingProfiles")
          .find({
            $or: collaborations.map(({ weddingKey, weddingOwnerUserId }) => ({
              weddingKey,
              ownerUserId: weddingOwnerUserId,
            })),
          })
          .project<{
            ownerUserId: string;
            weddingKey: string;
            displayName: string;
            weddingDate: string;
          }>({ ownerUserId: 1, weddingKey: 1, displayName: 1, weddingDate: 1 })
          .toArray()
      : [];
    const weddingByKey = new Map(
      weddings.map((wedding) => [`${wedding.ownerUserId}:${wedding.weddingKey}`, wedding]),
    );
    const activeWeddings = collaborations.flatMap(({ weddingKey, weddingOwnerUserId }) => {
      const wedding = weddingByKey.get(`${weddingOwnerUserId}:${weddingKey}`);
      return wedding ? [{ ...wedding }] : [];
    });
    return (
      <VendorWorkspace
        businessName={String(profile.businessName)}
        contactName={String(profile.contactName || profile.businessName)}
        portfolioCount={Array.isArray(profile.portfolioImages) ? profile.portfolioImages.length : 0}
        services={Array.isArray(profile.services) ? profile.services.map(String) : []}
        activeWeddings={activeWeddings.map((wedding) => ({
          weddingKey: wedding.weddingKey,
          displayName: wedding.displayName,
          weddingDate: wedding.weddingDate,
        }))}
        requests={requests.map((request) => ({
          id: String(request._id),
          coupleName: String(request.coupleName ?? ""),
          weddingDate: String(request.weddingDate ?? ""),
          venue: String(request.venue ?? ""),
          location: String(request.location ?? ""),
          service: String(request.service ?? ""),
          message: String(request.message ?? ""),
          status: String(request.status ?? "Pending") as VendorRequestValue["status"],
          weddingKey: String(request.weddingKey ?? ""),
        }))}
        requestPagination={
          paginatedResult([], pagination.page, pagination.pageSize, totalRequests).pagination
        }
      />
    );
  }
  const text = await getTextTranslator();

  return (
    <div className="section-stack">
      <PageHeader
        eyebrow="Lumen & Lace Studio"
        title="Good morning, Zoë"
        description="Your bookings, enquiries and client moments for the week."
        action={
          <Link className="button button-primary" href="/settings">
            {text("Edit public profile")}
          </Link>
        }
      />
      <section className="stats-grid">
        <StatCard label="Confirmed bookings" value="12" detail="Next 6 months" tone="rose" />
        <StatCard label="Open enquiries" value="5" detail="2 awaiting your reply" tone="gold" />
        <StatCard label="Revenue booked" value="R 386k" detail="+18% year on year" tone="sage" />
        <StatCard label="Average rating" value="4.9" detail="from 48 reviews" tone="blue" />
      </section>
      <section className="dashboard-grid">
        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">{text("Booking requests")}</p>
              <h3>{text("Ready for your response")}</h3>
            </div>
            <Link className="button button-secondary" href="/marketplace">
              {text("View marketplace")}
            </Link>
          </div>
          <div className="request-list">
            <div>
              <span className="avatar">KN</span>
              <p>
                <strong>Karabo & Neo</strong>
                <small>{text("21 March 2027 · Full-day photography")}</small>
              </p>
              <StatusPill tone="gold">New</StatusPill>
            </div>
            <div>
              <span className="avatar">NS</span>
              <p>
                <strong>Nandi & Sam</strong>
                <small>{text("13 December 2026 · Photo + film")}</small>
              </p>
              <StatusPill tone="rose">Follow up</StatusPill>
            </div>
            <div>
              <span className="avatar">JL</span>
              <p>
                <strong>Jessica & Liam</strong>
                <small>{text("07 November 2026 · Album add-on")}</small>
              </p>
              <StatusPill tone="neutral">Quote sent</StatusPill>
            </div>
          </div>
        </article>
        <article className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">{text("Next booking")}</p>
              <h3>{text("Ruth & Izzy")}</h3>
            </div>
            <StatusPill tone="sage">Confirmed</StatusPill>
          </div>
          <div className="next-booking">
            <strong>18</strong>
            <span>
              {text("OCT")}
              <br />
              2026
            </span>
            <div>
              <p>{text("Shepstone Gardens")}</p>
              <small>{text("Johannesburg · 12:30 arrival")}</small>
            </div>
          </div>
          <div className="booking-checklist">
            <span>
              <i>✓</i>
              {text("Contract signed")}
            </span>
            <span>
              <i>✓</i>
              {text("Deposit received")}
            </span>
            <span>
              <i>○</i>
              {text("Final timeline approval")}
            </span>
          </div>
          <Link className="button button-secondary button-wide" href="/weddings/ruth-izzy">
            {text("Open wedding brief")}
          </Link>
        </article>
      </section>
      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">{text("Performance")}</p>
            <h3>{text("Enquiries to confirmed bookings")}</h3>
          </div>
          <YesSelect
            ariaLabel={text("Performance period")}
            className="performance-period"
            defaultValue="Last 6 months"
            id="vendor-performance-period"
            name="performancePeriod"
            options={["Last 6 months", "Last 12 months", "This year"].map((item) => ({
              value: item,
              label: text(item),
            }))}
          />
        </div>
        <div className="performance-layout">
          <div className="conversion-ring">
            <span>
              <b>64%</b>
              {text("conversion")}
            </span>
          </div>
          <div className="performance-stats">
            <div>
              <span>{text("Average response")}</span>
              <strong>2h 18m</strong>
            </div>
            <div>
              <span>{text("Profile views")}</span>
              <strong>1,284</strong>
            </div>
            <div>
              <span>{text("Package saves")}</span>
              <strong>219</strong>
            </div>
          </div>
          <div className="mini-chart wide">
            {[24, 38, 42, 36, 58, 49, 65, 57, 72, 68, 81, 88].map((height, index) => (
              <i style={{ height: `${height}%` }} key={index} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
