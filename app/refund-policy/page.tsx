import type { Metadata } from "next";
import Link from "next/link";
import { getTextTranslator } from "@/lib/i18n-server";

export const metadata: Metadata = { title: "Refund Policy" };

export default async function RefundPolicyPage() {
  const text = await getTextTranslator();
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-slate-800">
      <p className="eyebrow">{text("Yes Planner")}</p>
      <h1 className="mb-3 font-serif text-4xl">{text("Refund Policy")}</h1>
      <p className="mb-8 text-sm text-yes-muted">{text("Last updated: 15 December 2026")}</p>
      <div className="space-y-5 leading-7">
        <p>
          {text("Yes Planner provides online planning tools and digital business services. We do not sell physical products or charge for shipping.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Prices and tax")}</h2>
        <p>
          {text("Monthly base prices are $5 for optional Couple AI, $15 for Vendor access and $20 for Venue access, excluding VAT. PayFast checkout converts the base price to rand using the displayed USD/ZAR reference rate, adds South African VAT at 15% when the selected billing country is South Africa, and shows the total before you authorise recurring payment. The rand amount is fixed for that mandate. Banks may add their own charges.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Requesting a refund")}</h2>
        <p>
          {text("Email yessplanner@gmail.com from your account address with the payment reference, charge date, amount and reason. Never include full card numbers or security codes. We will review the request and may check the payment with PayFast. A request is not an approval or a cancellation.")}
        </p>
        <p>
          {text("We will investigate unauthorised or duplicate charges and charges taken after confirmed cancellation. An approved refund is normally returned through the original payment method when supported by PayFast. We will tell you the outcome using your account contact details.")}
        </p>
        <p>
          {text("This policy does not remove refund, cancellation or consumer rights provided by law. A mandatory legal right takes priority over this request process.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Cancellation and access")}</h2>
        <p>
          {text("To stop future renewals, follow the")}{" "}<Link className="underline" href="/cancellation-policy">{text("Cancellation Policy")}</Link>. {text("A refund request does not stop a renewal. Paid access normally continues until the paid period ends after cancellation is confirmed. Digital access is covered by the")}{" "}<Link className="underline" href="/delivery-policy">{text("Digital Service Delivery Policy")}</Link>.
        </p>
      </div>
    </main>
  );
}
