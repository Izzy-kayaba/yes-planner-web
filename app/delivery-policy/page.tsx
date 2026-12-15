import type { Metadata } from "next";
import Link from "next/link";
import { getTextTranslator } from "@/lib/i18n-server";

export const metadata: Metadata = { title: "Digital Service Delivery" };

export default async function DeliveryPolicyPage() {
  const text = await getTextTranslator();
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-slate-800">
      <p className="eyebrow">{text("Yes Planner")}</p>
      <h1 className="mb-3 font-serif text-4xl">{text("Digital Service Delivery Policy")}</h1>
      <p className="mb-8 text-sm text-yes-muted">{text("Last updated: 15 December 2026")}</p>
      <div className="space-y-5 leading-7">
        <p>
          {text("Yes Planner sells access to online software. We do not sell or ship physical products, so there is no shipping fee, delivery address or physical delivery schedule.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Account access")}</h2>
        <p>
          {text("After registration, email verification and onboarding, available free features are provided in the account. Paid features become available after the server verifies the payment notification and activates the subscription. Returning from a payment page alone does not confirm payment.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Subscriptions and trial")}</h2>
        <p>
          {text("Couple AI is an optional $5 monthly subscription. Vendor access is $15 and Venue access is $20 per month after a 30-day trial. Prices are displayed in USD excluding VAT. PayFast converts them to ZAR, adds South African VAT at 15% when the selected billing country is ZA, and shows the total before recurring-payment authorisation. The authorised rand amount is fixed for that mandate. Checkout shows trial dates and the first scheduled payment.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Problems receiving access")}</h2>
        <p>
          {text("If payment is confirmed but paid features do not appear, check Billing. If the problem remains, email yessplanner@gmail.com with your account email and payment reference. Do not send full card details. We will check the provider notification and account record.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Availability and cancellation")}</h2>
        <p>
          {text("Access is provided online and depends on account verification, payment status and service availability. Cancellation and paid-through access are explained in the")}{" "}<Link className="underline" href="/cancellation-policy">{text("Cancellation Policy")}</Link>. {text("Refund requests are handled under the")}{" "}<Link className="underline" href="/refund-policy">{text("Refund Policy")}</Link>.
        </p>
        <p>
          {text("The main service terms are in the")}{" "}<Link className="underline" href="/terms-of-service">{text("Terms of Service")}</Link>.
        </p>
      </div>
    </main>
  );
}
