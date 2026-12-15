type AccountType = "Couple" | "Vendor" | "Venue";
type Destination = { href: string; name: string; help: string; roles?: readonly AccountType[] };

const destinations: readonly Destination[] = [
  { href: "/settings", name: "Settings", help: "Edit profile, notifications, language and region, security, and connected accounts. Use the named tab." },
  { href: "/settings?tab=billing", name: "Settings → Billing", help: "Review or manage your own subscription, VAT, and tax invoices; a cancel option appears only when eligible. For the policy itself link directly to /cancellation-policy." },
  { href: "/cancellation-policy", name: "Cancellation Policy", help: "Yes Planner’s subscription cancellation policy. Distinguish it from a vendor’s own terms only if the question mentions a vendor contract." },
  { href: "/refund-policy", name: "Refund Policy", help: "Yes Planner’s refund policy." },
  { href: "/terms-of-service", name: "Terms of Service", help: "Yes Planner’s service terms." },
  { href: "/privacy-policy", name: "Privacy Policy", help: "How Yes Planner processes data." },
  { href: "/delivery-policy", name: "Digital Service Delivery Policy", help: "How access to the digital service is provided." },
  { href: "/support", name: "Help & support", help: "For account or product questions you cannot answer from this guide." },
  { href: "/marketplace", name: "Vendor marketplace", help: "Browse public vendor listings; do not invent counts, availability or prices." },
  { href: "/messages", name: "Messages", help: "Read and reply to your own conversations in the app; Sapphire cannot open a conversation for you or send messages." },
  { href: "/vendor", name: "Vendor portal", help: "Review booking requests and open active couple workspaces.", roles: ["Vendor", "Venue"] },
  { href: "/vendor/account", name: "Edit public profile", help: "From Vendor portal select Edit public profile to update the business listing.", roles: ["Vendor", "Venue"] },
  { href: "/planner", name: "Wedding planner", help: "For vendors who offer wedding planning, open the workspaces shared with their planning team.", roles: ["Vendor"] },
  { href: "/dashboard", name: "Wedding dashboard", help: "Open your own wedding workspace and choose its planning sections there. Never invent a private wedding URL.", roles: ["Couple"] },
];

export function sapphireDestinations(accountType: AccountType) {
  return destinations.filter(({ roles }) => !roles || roles.includes(accountType));
}
