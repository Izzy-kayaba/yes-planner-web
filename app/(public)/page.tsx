import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/ui/Brand";
import { getTextTranslator } from "@/lib/i18n-server";
import Image from "next/image";
import { CoupleTestimonials } from "@/features/public/CoupleTestimonials";
import { DisplayMoney } from "@/components/currency/DisplayMoney";
import { getAuthorizedSession } from "@/lib/auth/session";
import { siteDescription, siteUrl } from "@/lib/site";

const features = [
  {
    title: "One calm command centre",
    body: "Budget, guests, tasks, vendors and your wedding-day timeline stay beautifully in sync.",
    image: "/assets/home-carrd-1.png",
  },
  {
    title: "Plan with your people",
    body: "Couples and assigned planners work from the same live plan, with ownership safely protected.",
    image: "/assets/home-card-2.jpeg",
  },
  {
    title: "Find exceptional vendors",
    body: "Discover trusted creative partners, compare packages and manage every booking in context.",
    image: "/assets/home-card-3.jpeg",
  },
];

export default async function HomePage() {
  if ((process.env.NEXT_PUBLIC_DATA_SOURCE ?? "api") !== "demo") {
    const session = await getAuthorizedSession();
    if (session) {
      redirect(
        session.user.role === "Vendor" || session.user.role === "Venue"
          ? "/vendor"
          : session.user.role === "SystemAdmin"
            ? "/admin"
            : "/dashboard",
      );
    }
  }
  const text = await getTextTranslator();
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}#organization`,
        name: "Yes Planner",
        url: siteUrl.toString(),
        logo: new URL("/favicon/android-chrome-512x512.png", siteUrl).toString(),
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}#website`,
        name: "Yes Planner",
        url: siteUrl.toString(),
        publisher: { "@id": `${siteUrl}#organization` },
      },
      {
        "@type": "SoftwareApplication",
        name: "Yes Planner",
        applicationCategory: "LifestyleApplication",
        operatingSystem: "Web",
        url: siteUrl.toString(),
        description: siteDescription,
      },
    ],
  };

  return (
    <main className="landing">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replaceAll("<", "\\u003c"),
        }}
      />
      <nav className="landing-nav page-width">
        <Brand />
        <div className="landing-links">
          <Link href="#experience">{text("Experience")}</Link>
          <Link href="#professionals">{text("For professionals")}</Link>
          <Link href="#stories">{text("Stories")}</Link>
        </div>
        <div className="landing-actions">
          <Link className="button button-ghost-white button-medium" href="/register">
            {text("Start planning")}
          </Link>
          <Link className="button button-primary text-center" href="/login">
            {text("Sign in")}
          </Link>
        </div>
      </nav>

      <section className="hero page-width">
        <div className="hero-copy">
          <p className="eyebrow">{text("Wedding planning, reimagined")}</p>
          <h1>
            {text("Your forever begins with a plan that feels")} <em>{text("effortless.")}</em>
          </h1>
          <p className="hero-lead">
            {text(
              "One considered space for your guests, budget, vendors and every beautiful detail in between.",
            )}
          </p>
          <div className="hero-actions">
            <Link className="button button-primary button-large" href="/login">
              {text("Plan your wedding")} <span>→</span>
            </Link>
            <Link className="button button-ghost-white button-large" href="/register">
              <span className="play">▶</span> {text("Explore the workspace")}
            </Link>
          </div>
          <div className="trust-row">
            <div className="avatar-stack">
              <span>TM</span>
              <span>AN</span>
              <span>SK</span>
              <span>+</span>
            </div>
            <div>
              <strong>{text("Loved by modern couples")}</strong>
              <span>{text("4.9 average planning experience")}</span>
            </div>
          </div>
        </div>

        <div
          className="hero-visual"
          aria-label={text("Preview of the Yes Planner wedding planning experience")}
        >
          <div className="hero-halo" />
          <div className="hero-photo">
            <div className="floral floral-left">✦</div>
            <Image
              className="hero-img"
              src="/assets/hero-image.jpeg"
              alt={text("Engaged couple celebrating together")}
              fill
              sizes="(max-width: 900px) 72vw, 420px"
              priority
            />
          </div>

          <div className="floating-card floating-budget">
            <div className="floating-icon">↗</div>
            <div>
              <span>{text("Budget on track")}</span>
              <strong>
                <DisplayMoney amountMinor={1_007_000} />
              </strong>
              <small>{text("remaining")}</small>
            </div>
          </div>

          <div className="floating-card floating-guests">
            <div className="progress-orb">72%</div>
            <div>
              <span>{text("Guest responses")}</span>
              <strong>{text("118 attending")}</strong>
              <small>{text("46 awaiting reply")}</small>
            </div>
          </div>
        </div>
      </section>

      <section className="partner-strip">
        <p>{text("Everything your celebration needs, in one considered place")}</p>
        <div>
          <span>
            VOGUE
            <br />
            <small>{text("WEDDINGS")}</small>
          </span>
          <span>
            WEDDING
            <br />
            <small>{text("CONCEPTS")}</small>
          </span>
          <span>THE KNOT</span>
          <span>BRIDES</span>
        </div>
      </section>

      <section className="experience page-width" id="experience">
        <div className="section-heading">
          <p className="eyebrow">{text("Beautifully organised")}</p>
          <h2>
            {text("Less managing.")}
            <br />
            <em>{text("More meaning.")}</em>
          </h2>
          <p>
            {text(
              "Thoughtful tools bring clarity to every phase, from the first shared idea to the last dance.",
            )}
          </p>
        </div>
        <div className="feature-grid">
          {features.map((feature) => (
            <article className="feature-card" key={feature.title}>
              <div className="feature-art">
                <Image
                  fill
                  sizes="(max-width: 760px) 100vw, 33vw"
                  src={feature.image}
                  alt=""
                  loading="lazy"
                  quality={78}
                />
              </div>
              <h3>{text(feature.title)}</h3>
              <p>{text(feature.body)}</p>
              <Link href="/register">{text("Discover more →")}</Link>
            </article>
          ))}
        </div>
      </section>

      <section className="professional-band" id="professionals">
        <div className="page-width professional-inner">
          <div>
            <p className="eyebrow light">{text("For wedding professionals")}</p>
            <h2>
              {text("Run the business.")}
              <br />
              {text("Keep the magic.")}
            </h2>
            <p>
              {text(
                "Manage clients, teams, bookings and finances without losing the personal touch that sets your work apart.",
              )}
            </p>
            <Link className="button button-light" href="/register">
              {text("Explore professional tools →")}
            </Link>
          </div>
          <div className="professional-preview">
            <div className="preview-window">
              <div className="preview-top">
                <span />
                <span />
                <span />
              </div>
              <p>{text("October portfolio")}</p>
              <strong>{text("6 active weddings")}</strong>
              {[76, 52, 88].map((value, index) => (
                <div className="preview-row" key={value}>
                  <i>{["AM", "JL", "NS"][index]}</i>
                  <span>
                    <b style={{ width: `${value}%` }} />
                  </span>
                  <small>{value}%</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <CoupleTestimonials />

      <footer className="landing-footer page-width">
        <Brand />
        <p>{text("Planning made personal, from yes to I do.")}</p>
        <nav aria-label="Legal and service policies" className="flex flex-wrap gap-4">
          <Link href="/terms-of-service">{text("Terms")}</Link>
          <Link href="/privacy-policy">{text("Privacy")}</Link>
          <Link href="/refund-policy">{text("Refunds")}</Link>
          <Link href="/cancellation-policy">{text("Cancellation")}</Link>
          <Link href="/delivery-policy">{text("Digital service delivery")}</Link>
        </nav>
        <span>{text("© 2026 Yes Planner")}</span>
      </footer>
    </main>
  );
}
