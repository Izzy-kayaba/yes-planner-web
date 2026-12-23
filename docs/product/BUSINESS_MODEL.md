# Business model

Yes Planner offers a free wedding-planning experience to Couples and paid business accounts for Vendors and Venues. The AI assistant is included with a Vendor or Venue trial and paid account. Couples can optionally pay for the assistant without paying for their wedding-planning workspace.

## Plans and prices

These are explicit price points for each currency. They are not calculated by converting one currency into another.

| Account and access | USD price | ZAR price | Billing rule |
| --- | ---: | ---: | --- |
| Couple planning workspace | Free | Free | No subscription required for the core wedding tools. |
| Couple AI assistant | $5/month before VAT | Converted to ZAR at checkout, plus applicable South African VAT | Optional add-on; access requires a confirmed active subscription. |
| Vendor account | $15/month before VAT | Converted to ZAR at checkout, plus applicable South African VAT | 30-day full-access trial, then recurring subscription. |
| Venue account | $20/month before VAT | Converted to ZAR at checkout, plus applicable South African VAT | 30-day full-access trial, then recurring subscription. |

The USD amounts are the customer-facing plan prices for every account, regardless of the user's saved currency preference for wedding budgets. When a new subscription starts, the server converts its USD price to ZAR using the latest published USD/ZAR reference rate and shows the exact rand amount before sending the customer to PayFast. PayFast requires a fixed ZAR recurring amount, so the amount and rate used are saved with the mandate and stay fixed for that subscription. Later exchange-rate changes do not silently change an existing mandate.

## Trial, renewal and access decisions

- A Vendor or Venue trial starts when the account is created and lasts 30 days. No payment details are required just to use the trial.
- A user can set up recurring billing during the trial. PayFast receives a zero initial amount and the stated ZAR recurring amount with the first billing date set to the end of the trial. If no subscription is set up, business features require a paid plan after the trial.
- A failed renewal receives a seven-day recovery period. The account retains access during that period while the payment problem is resolved. After it ends, business APIs are restricted until payment is confirmed.
- Cancelling stops the next renewal. The user keeps paid access through the next scheduled billing date. Billing, personal account settings, profile maintenance, and support remain accessible after business access is paused.
- Couples keep core planning tools without a subscription. Only the AI assistant is gated by the Couple AI subscription.
- Vendor and Venue AI access is part of their trial or active paid plan; it is not a separate add-on.

The server confirms payment through PayFast notifications before activating a subscription. A role, a browser flag, a pending checkout, or a business profile does not prove payment. Existing subscriptions retain their already-authorized provider amount; new price points apply to new checkouts until a separate migration or customer-approved price change is completed.

## Payment and regional availability

PayFast's recurring amount in this integration is denominated in ZAR. The displayed USD plan price is converted once when a new mandate is prepared, using the published reference rate captured with that mandate. The exact recurring ZAR amount is presented for confirmation before checkout. PayFast's separate multi-currency option may then let eligible international cardholders choose a card currency; that option does not calculate or update the subscription's ZAR mandate amount.

Tax treatment, statutory renewal notices, consumer cancellation rights, refund handling, and final subscription terms require review for the markets in which Yes Planner operates. This product document records application behavior; it is not a substitute for legal or tax advice.

See [subscriptions](../domains/subscriptions.md), [Sapphire](SAPPHIRE_ASSISTANT.md), [multi-tenancy](../architecture/MULTI_TENANCY.md), and [the roadmap](ROADMAP.md).
