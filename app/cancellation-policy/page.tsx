import type { Metadata } from "next";
import Link from "next/link";
import { getTextTranslator } from "@/lib/i18n-server";

export const metadata: Metadata = { title: "Cancellation Policy" };

export default async function CancellationPolicyPage() {
  const text = await getTextTranslator();
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-slate-800">
      <p className="eyebrow">{text("Yes Planner")}</p>
      <h1 className="mb-3 font-serif text-4xl">{text("Cancellation Policy")}</h1>
      <p className="mb-8 text-sm text-yes-muted">{text("Last updated: 15 December 2026")}</p>
      <div className="space-y-5 leading-7">
        <p>
          {text("Vendor and Venue accounts include a 30-day trial. Couple AI is an optional monthly subscription. A recurring PayFast mandate is created after the account holder reviews and authorises the amount and schedule.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("How to cancel")}</h2>
        <p>
          {text("Sign in and use subscription controls in Billing or Settings → Billing. If unavailable, email yessplanner@gmail.com from your account address for help. We will confirm when your request has been sent to PayFast.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("When cancellation takes effect")}</h2>
        <p>
          {text("Cancellation is complete after PayFast confirms it and Yes Planner records the result. The next renewal is stopped. Paid features normally remain available through the paid-through date in Billing. After that date, Vendor and Venue paid features and Couple AI access end. Free Couple planning features remain available.")}
        </p>
        <p>
          {text("If cancellation is pending, check Billing or contact support before submitting another request. Cancellation does not automatically refund a previous charge. Read the")}{" "}<Link className="underline" href="/refund-policy">{text("Refund Policy")}</Link>.
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Trial and renewal")}</h2>
        <p>
          {text("Checkout shows the Vendor or Venue trial dates and first scheduled charge. Unless shown otherwise, the authorised mandate starts after the 30-day trial and renews monthly until cancellation is confirmed. The price and applicable South African VAT appear before authorisation.")}
        </p>
        <p>
          {text("This policy does not limit cancellation rights provided by law. Digital access details are in the")}{" "}<Link className="underline" href="/delivery-policy">{text("Digital Service Delivery Policy")}</Link>.
        </p>
      </div>
    </main>
  );
}
