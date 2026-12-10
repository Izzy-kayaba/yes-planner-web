# Billing and subscriptions

## Implemented locally: PayFast sandbox

Customer-facing monthly prices are $5 for Couple AI, $15 for Vendor, and $20 for Venue, regardless of the saved currency preference used for wedding budgets. For each new mandate, the server converts the USD plan price to ZAR using the latest published USD/ZAR reference rate, rounds to cents and presents the exact recurring rand amount for confirmation. It saves the amount, rate, rate date and source on the payment and subscription records. PayFast recurring mandates use a fixed ZAR amount; that amount stays fixed for that mandate. PayFast Multi-Currency Pricing is a separate merchant setting that may let eligible international cardholders select a card currency at checkout; it does not convert a USD plan price into the mandate's ZAR amount. The Couple workspace itself remains free.

Vendor and Venue accounts receive a 30-day trial from account creation. No card is required to use the trial. A user may establish a PayFast mandate during the trial with a zero initial amount and the recurring charge scheduled for the trial end. If they do not establish a mandate, or do not have an active subscription after the trial, the server restricts business API access. Billing, support, profile maintenance, and personal account settings remain reachable. Marketplace cards are hidden when the trial, paid period, and any recovery window have ended.

The AI assistant is part of the Vendor and Venue trial/paid entitlement. Couples pay only for the optional Couple AI add-on; no subscription is required for their planning workspace.

Cancellation is confirmed with PayFast before local state changes. Access remains through the next scheduled billing date. A failed renewal receives a seven-day recovery period; server feature access and the marketplace listing are paused afterward until payment is confirmed. Existing provider mandates keep their authorized amount; changing the catalog price does not silently alter an existing recurring mandate.

## Local sandbox configuration

Copy the PayFast sandbox values from the merchant's sandbox account into the local environment file. Do not use live merchant credentials here:

- `PAYFAST_SANDBOX_MERCHANT_ID`
- `PAYFAST_SANDBOX_MERCHANT_KEY`
- `PAYFAST_SANDBOX_PASSPHRASE`

The plan prices are defined with the application and do not need separate price environment variables. The app uses `NEXT_PUBLIC_SITE_URL` as its deployment-specific base URL, so no separate PayFast URL is needed. For local UI exploration, set it to `http://localhost:3000`; remotely accessible sandbox checks need an HTTPS tunnel URL because PayFast cannot send notifications to plain localhost. Sandbox checkout stays disabled if the merchant settings or site URL are absent. Checkout sends the ZAR recurring amount derived from the USD plan price and the latest published reference rate, independent of the account's wedding-budget currency. If the rate service is unavailable or returns a stale or invalid quote, checkout stops safely and asks the user to retry. Confirm PayFast Multi-Currency Pricing separately in the merchant account before relying on its optional buyer card-currency display.

PayFast's subscription request uses a zero initial amount while the account's 30-day trial is still open, and schedules the configured recurring amount at the trial end. If checkout begins after the trial, the configured amount is charged immediately and later monthly charges follow PayFast's schedule. The server verifies Instant Transaction Notifications (ITNs) with their signature, merchant ID, PayFast validation endpoint, transaction ID and expected amount before updating a subscription. Duplicate provider transaction IDs are recorded once and claimed for a single worker. Failed or cancelled notifications update the local subscription state; an account past its trial with no active subscription is excluded from the public marketplace directory.

Database collections are `billingPayments`, `billingEvents` and `subscriptions`. Indexes enforce unique checkout IDs, provider transaction IDs and one subscription per user. Card data remains with PayFast; the app stores the provider subscription token needed to identify subsequent notifications.

## Test boundary and production requirements

The code is sandbox-only. No PayFast credentials are included in the repository, no live credentials or production settings are supported by these routes, and no real charge has been made. A local build or API check is not proof of a completed sandbox transaction. Before considering production billing, implement a separately reviewed live-provider configuration, verify PayFast trial and renewal notifications end to end, establish cancellation/card-update/refund handling, validate subscription states and marketplace access with synthetic accounts, and obtain approval for the live price/currency presentation and legal subscription terms. Do not enable production payment credentials until those requirements are met.

PayFast references: [Recurring Billing developer documentation](https://developers.payfast.co.za/docs) and [Multi-Currency Pricing](https://payfast.io/features/multi-currency-pricing/).
