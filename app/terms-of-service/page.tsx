import type { Metadata } from "next";
import Link from "next/link";
import { getTextTranslator } from "@/lib/i18n-server";

export const metadata: Metadata = { title: "Terms of Service" };

export default async function TermsOfServicePage() {
  const text = await getTextTranslator();
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-slate-800">
      <p className="eyebrow">{text("Yes Planner")}</p>
      <h1 className="mb-3 font-serif text-4xl">{text("Terms of Service")}</h1>
      <p className="mb-8 text-sm text-yes-muted">{text("Last updated: 15 December 2026")}</p>
      <div className="space-y-5 leading-7">
        <p>
          {text("These terms apply when you create or use a Yes Planner account. Yes Planner provides online wedding-planning tools and a marketplace where couples can discover wedding businesses. By using the service, you agree to these terms and the linked policies.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Accounts and account information")}</h2>
        <p>
          {text("Keep your account details accurate, protect your sign-in credentials and tell us promptly if you suspect unauthorised access. You are responsible for activity carried out through your account. Use only the features available to your account type and current access status.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Couple planning tools")}</h2>
        <p>
          {text("Couples can organise wedding details, guests, budgets, tasks, timelines, seating, vendors, bookings and documents, and create a guest-facing wedding website. You choose what to publish and must have permission to share the information, photographs and guest details you add.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Vendor and venue listings")}</h2>
        <p>
          {text("Vendors and venues are responsible for the accuracy and permissions for their business information, services, availability, portfolios and prices. A marketplace listing is not a recommendation, guarantee or endorsement. Couples and businesses agree wedding services, bookings, deposits and contracts directly; Yes Planner subscription checkout does not collect payment for those services.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Subscriptions, trials and price")}</h2>
        <p>
          {text("Current monthly prices are $5 for optional Couple AI, $15 for Vendor access and $20 for Venue access. Yes Planner is not VAT-registered and does not charge VAT. Vendor and Venue accounts receive a 30-day trial with no payment details required. Checkout shows the total before recurring payments are authorised after the trial. The Couple workspace remains available without Couple AI.")}
        </p>
        <p>
          {text("Prices are displayed in USD. PayFast charges subscriptions in ZAR. Checkout shows the rand amount and South African VAT calculated for the selected billing country before authorisation. The ZAR amount and exchange-rate basis are fixed for that mandate. PayFast may offer eligible cardholders a separate card-currency conversion, and your bank may apply its own charges.")}
        </p>
        <p>
          {text("Subscriptions renew monthly until cancellation is confirmed by PayFast. Paid access normally continues through the date shown in Billing. A failed or pending payment may affect access.")} {text("Read our")}{" "}
          <Link className="underline" href="/cancellation-policy">{text("Cancellation Policy")}</Link>,{" "}
          <Link className="underline" href="/refund-policy">{text("Refund Policy")}</Link> {text("and")}{" "}
          <Link className="underline" href="/delivery-policy">{text("Digital Service Delivery Policy")}</Link>.
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("PayFast and payment status")}</h2>
        <p>
          {text("PayFast processes subscription checkout and recurring mandates. Yes Planner records the plan, amount, currency, payment reference and status needed to manage access. A return from PayFast alone does not prove payment; access changes after the payment notification is validated.")}
        </p>
        <p>
          {text("Invoices for confirmed subscription payments are available in Billing and can be printed or saved as a PDF. A zero-value trial mandate setup does not count as a paid invoice.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Sapphire and automated suggestions")}</h2>
        <p>
          {text("Sapphire can make mistakes or give incomplete suggestions. Check important decisions, supplier information, contracts, safety matters and financial details independently. Sapphire is not professional, legal, tax or financial advice.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Acceptable use and service changes")}</h2>
        <p>
          {text("Do not use Yes Planner unlawfully, mislead users, infringe rights, upload harmful material, interfere with the service or access another person’s account without permission. We may restrict access for abuse, security risks, non-payment or legal requirements. We may update features and will take reasonable steps to communicate material service changes.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Policies and contact")}</h2>
        <p>
          {text("The")}{" "}<Link className="underline" href="/privacy-policy">{text("Privacy Policy")}</Link>{" "}{text("explains how information is handled. Contact yessplanner@gmail.com with questions.")}
        </p>
        <p>
          {text("These terms do not remove consumer rights that cannot legally be excluded. If one provision cannot be enforced, the remaining terms continue to apply where permitted by law.")}
        </p>
      </div>
    </main>
  );
}
