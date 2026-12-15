import type { Metadata } from "next";
import Link from "next/link";
import { getTextTranslator } from "@/lib/i18n-server";

export const metadata: Metadata = { title: "Privacy Policy" };

export default async function PrivacyPolicyPage() {
  const text = await getTextTranslator();
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-slate-800">
      <p className="eyebrow">{text("Yes Planner")}</p>
      <h1 className="mb-3 font-serif text-4xl">{text("Privacy Policy")}</h1>
      <p className="mb-8 text-sm text-yes-muted">{text("Last updated: 15 December 2026")}</p>
      <div className="space-y-5 leading-7">
        <p>
          {text("This policy describes how Yes Planner uses information for the wedding-planning workspace, marketplace, messages, guest websites and subscriptions. We use information to provide and protect these services, respond to requests and meet legal obligations.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Information you provide")}</h2>
        <p>
          {text("Depending on your account and features, information may include your name, email, phone number, account type, billing country, wedding details, guest information, budgets, tasks, seating plans, messages, documents, photographs, public business details, enquiries and Sapphire prompts. Add only information you are permitted to provide. You control which wedding and business details are made public.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Sign-in and service providers")}</h2>
        <p>
          {text("Google or Facebook shares the identity information needed when you choose social sign-in. Resend may process service emails. PayFast processes checkout information and sends payment references, amounts, currency and status needed to manage your subscription. Yes Planner forms do not request card details. Providers handle information under their own privacy notices.")}
        </p>
        <p>
          {text("For confirmed subscription payments, we retain the transaction reference, the saved tax breakdown and the seller details used to issue your invoice. You can access eligible invoices in Billing. We retain invoice records as financial records where required by law.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("How information is used")}</h2>
        <p>
          {text("We use information to operate accounts and planning tools, show public listings and published wedding pages, deliver messages and notifications, process subscriptions, provide support, prevent fraud and abuse, improve the service and meet applicable requirements. We do not sell personal information.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Public and shared information")}</h2>
        <p>
          {text("Marketplace details are visible as described in each listing. Wedding details become public when a couple publishes them. Workspace collaborators can see information shared with that workspace. Copies or search indexes held by others may remain after information is removed from Yes Planner.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Retention and security")}</h2>
        <p>
          {text("We keep information while needed to operate accounts, provide requested features, resolve disputes, maintain records or meet legal requirements. Retention depends on the information and why it was collected. We use safeguards to protect information, but no online service can guarantee absolute security.")}
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Your choices and requests")}</h2>
        <p>
          {text("You can update information in account settings and request access, correction or deletion by contacting yessplanner@gmail.com. Some information may need to be retained by law or for transaction records. See the")}{" "}
          <Link className="underline" href="/data-deletion">{text("data deletion instructions")}</Link>.
        </p>
        <h2 className="pt-4 text-2xl font-semibold">{text("Children and contact")}</h2>
        <p>
          {text("Yes Planner is designed for adults planning weddings and wedding businesses. Contact yessplanner@gmail.com with privacy questions or requests. Subscription terms are in the")}{" "}<Link className="underline" href="/terms-of-service">{text("Terms of Service")}</Link>.
        </p>
      </div>
    </main>
  );
}
