# Billing and subscriptions

## Implemented locally: PayFast sandbox

The authenticated Billing page provides a PayFast sandbox checkout for Vendor and Venue accounts. A Vendor or Venue marketplace listing is visible during the 30-day period that starts when its owner account was created. After that period, the listing remains visible only while the owner's subscription is active. Seeded directory cards and unrelated legacy listings retain their existing visibility rules.

The account page displays a $10 USD monthly plan price. PayFast recurring subscriptions are configured in ZAR, so each sandbox environment must explicitly set the recurring rand amount. The interface shows both values and explains that the $10 value is a plan reference: the recurring PayFast mandate is the configured ZAR amount, and a card issuer or PayFast may apply currency conversion. The application does not calculate an exchange rate. Do not describe the PayFast subscription as a guaranteed fixed $10 USD debit.

Couples' AI assistant plan is $5/month, but the assistant is not implemented. The amount is informational only. Couples cannot start a paid checkout and no payment is collected for that feature.

## Local sandbox configuration

Copy the PayFast sandbox values from the merchant's sandbox account into the local environment file. Do not use live merchant credentials here:

- `PAYFAST_SANDBOX_MERCHANT_ID`
- `PAYFAST_SANDBOX_MERCHANT_KEY`
- `PAYFAST_SANDBOX_PASSPHRASE`
- `PAYFAST_VENDOR_MONTHLY_ZAR_AMOUNT`
- `PAYFAST_VENUE_MONTHLY_ZAR_AMOUNT`

The app uses `NEXT_PUBLIC_SITE_URL` as its deployment-specific base URL, so no separate PayFast URL is needed. For local UI exploration, set it to `http://localhost:3000`; remotely accessible sandbox checks need an HTTPS tunnel URL because PayFast cannot send notifications to plain localhost. Sandbox checkout stays disabled if the required merchant settings, site URL, or explicit ZAR amount are absent.

PayFast's subscription request uses a zero initial amount while the account's 30-day trial is still open, and schedules the configured recurring amount at the trial end. If checkout begins after the trial, the configured amount is charged immediately and later monthly charges follow PayFast's schedule. The server verifies Instant Transaction Notifications (ITNs) with their signature, merchant ID, PayFast validation endpoint, transaction ID and expected amount before updating a subscription. Duplicate provider transaction IDs are recorded once and claimed for a single worker. Failed or cancelled notifications update the local subscription state; an account past its trial with no active subscription is excluded from the public marketplace directory.

Database collections are `billingPayments`, `billingEvents` and `subscriptions`. Indexes enforce unique checkout IDs, provider transaction IDs and one subscription per user. Card data remains with PayFast; the app stores the provider subscription token needed to identify subsequent notifications.

## Test boundary and production requirements

The code is sandbox-only. No PayFast credentials are included in the repository, no live credentials or production settings are supported by these routes, and no real charge has been made. A local build or API check is not proof of a completed sandbox transaction. Before considering production billing, implement a separately reviewed live-provider configuration, verify PayFast trial and renewal notifications end to end, establish cancellation/card-update/refund handling, validate subscription states and marketplace access with synthetic accounts, and obtain approval for the live price/currency presentation and legal subscription terms. Do not enable production payment credentials until those requirements are met.

PayFast references: [Recurring Billing developer documentation](https://developers.payfast.co.za/docs) and [Multi-Currency Pricing](https://payfast.io/features/multi-currency-pricing/).
