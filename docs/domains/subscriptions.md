# Billing and subscriptions

## Plans and access

Customer-facing monthly base prices are $5 for Couple AI, $15 for Vendor and $20 for Venue, excluding VAT. For each new mandate, the server converts the USD base price to ZAR using the latest published USD/ZAR reference rate, rounds the base to cents, calculates South African VAT at 15% when the selected billing country is ZA, and presents the net amount, VAT and total before checkout. The gross ZAR total is sent to PayFast and saved with the billing country, VAT rate and amounts. Countries outside South Africa currently receive no South African VAT calculation. This is not a calculation of other countries’ taxes. The saved gross mandate amount and its rate and tax details remain fixed for that mandate. PayFast Multi-Currency Pricing is separate and may let eligible international cardholders select a card currency. It does not change the ZAR mandate amount. The Couple workspace remains free.

Vendor and Venue accounts receive a 30-day trial from account creation. No card is required to use the trial. A user may establish a PayFast mandate during the trial with a zero initial amount and the recurring charge scheduled for the trial end. If no active subscription is present after the trial, the server restricts business API access. Billing, support, profile maintenance and personal account settings remain reachable. Marketplace cards are hidden when the trial, paid period and any recovery window have ended.

Sapphire is included with Vendor and Venue trial and paid access. Couples pay only for optional Couple AI. No subscription is required for the Couple planning workspace.

Cancellation is confirmed with PayFast before local state changes. Access remains through the next scheduled billing date. A failed renewal receives a seven-day recovery period. Server feature access and the marketplace listing are paused afterward until payment is confirmed. Existing mandates keep their authorized amount. Changing the catalog price does not silently alter an existing mandate.

## Subscription invoices

The verified PayFast notification records each confirmed transaction, its ZAR amount, the saved VAT breakdown and the account that paid. Zero-value mandate setup during a trial is not treated as a paid invoice. The Billing page lists confirmed charges and provides an authenticated, account-specific invoice that can be printed or saved as PDF. Invoice records are created once per PayFast transaction, receive a database-backed sequential number, and retain a snapshot of the seller details used when first issued. A payment from another account cannot be retrieved by changing the invoice link.

Before invoice access is available, set `INVOICE_SELLER_LEGAL_NAME`, `INVOICE_SELLER_REGISTERED_ADDRESS` and `INVOICE_SELLER_VAT_NUMBER` in the deployment environment from the business’s verified SARS/CIPC records. `INVOICE_SELLER_EMAIL` is optional. Do not use a trading name in place of the legal entity or guess the registered address or VAT number. These values are deliberately blank in `.env.example` and this implementation does not change any active environment settings.

The current plan charges are below R5,000, so the invoice uses the SARS abridged-invoice fields. If a confirmed charge exceeds R5,000, the app withholds the invoice because account billing addresses and recipient VAT details are not yet collected for a full tax invoice. Add and verify those recipient details before supporting charges at or above that threshold. The current VAT amount comes from the tax breakdown saved with the mandate. South African VAT is shown where that stored rate applies. For billing countries outside South Africa, the invoice reflects the stored 0% South African VAT calculation. This does not establish the tax treatment in another country. Confirm the treatment of cross-border supplies with a tax adviser before relying on invoices for those transactions.

SARS describes the supplier name, address and VAT registration number, an individual serial number and issue date, an accurate service description, and the value and VAT as invoice fields. It permits an abridged invoice for consideration of R5,000 or less. The current account model does not collect recipient billing addresses or VAT numbers, so the app refuses to generate a full invoice above that amount. See the [SARS tax invoice requirements](https://www.sars.gov.za/businesses-and-employers/government/tax-invoices/).

## Provider configuration

`PAYFAST_MODE` selects `sandbox` or `live` and defaults to `sandbox`. Use sandbox credentials in local development and staging. Configure the live credentials only in the production deployment after the merchant account is approved.

Sandbox variables:

- `PAYFAST_SANDBOX_MERCHANT_ID`
- `PAYFAST_SANDBOX_MERCHANT_KEY`
- `PAYFAST_SANDBOX_PASSPHRASE`

Live variables:

- `PAYFAST_LIVE_MERCHANT_ID`
- `PAYFAST_LIVE_MERCHANT_KEY`
- `PAYFAST_LIVE_PASSPHRASE`

The app uses `NEXT_PUBLIC_SITE_URL` as its deployment-specific base URL, so no separate PayFast URL is needed. Locally, use `http://localhost:3000` for UI work. PayFast sandbox callbacks require a public HTTPS tunnel because PayFast cannot notify plain localhost. Checkout stays disabled if the selected merchant values or site URL are absent.

Checkout stops if the exchange-rate service is unavailable or returns an invalid or stale quote. The server verifies payment notifications with their signature, merchant ID, the selected PayFast validation endpoint, transaction ID and expected amount before changing subscription state. Duplicate provider transaction IDs are recorded once and claimed for a single worker. Card data remains with PayFast. Yes Planner stores the provider subscription token needed to identify later notifications and manage cancellation.

## Verification boundary

The code supports separate sandbox and live settings, but this checkout has not been used to make a live charge. Local tests and builds do not prove the merchant account, mandate, trial, renewal, cancellation, refund or marketplace access end to end. Before enabling live credentials, verify production merchant settings, trial and renewal notifications, cancellation and refund handling, subscription states, marketplace access with synthetic accounts, and the published prices and legal subscription terms. Keep `PAYFAST_MODE=sandbox` until those checks are complete. Never place live credentials in local or staging settings.

Billing country is explicitly confirmed by the account holder and saved on the account before a new mandate is created. Existing mandates keep the amount already authorised at PayFast. The current code does not silently alter existing recurring mandates when tax rules or prices change. Before production launch, reconcile any existing mandates and determine whether customers must cancel and authorise a replacement mandate. Confirm the tax treatment of international supplies and the evidence required for zero-rating with the business tax adviser before collecting live payments.

PayFast references: [Recurring Billing developer documentation](https://developers.payfast.co.za/docs) and [Multi-Currency Pricing](https://payfast.io/features/multi-currency-pricing/).
