# Sapphire — Yes Planner AI assistant

## Purpose and audience

Sapphire is Yes Planner’s planning assistant for verified Couple, Vendor and Venue accounts. It helps the signed-in user think through wedding-related questions, compare options and choose practical next steps. Sapphire is a guide; the user remains responsible for decisions and actions.

Access follows the user’s own account and billing record:

- **Couples:** Sapphire is an optional $5/month subscription before VAT. Core wedding planning is free. Before PayFast checkout, the user sees the ZAR base, applicable South African VAT and total calculated from the latest published USD/ZAR reference rate; that gross amount is fixed for the mandate.
- **Vendors:** Sapphire is included in the 30-day trial and while the Vendor subscription is active. The displayed plan price is $15/month before VAT; a new mandate is confirmed in ZAR with applicable South African VAT shown separately.
- **Venues:** Sapphire is included in the 30-day trial and while the Venue subscription is active. The displayed plan price is $20/month before VAT; a new mandate is confirmed in ZAR with applicable South African VAT shown separately.
- A failed renewal has a seven-day recovery period. The account’s trial starts at account creation; delaying email verification does not reset the trial clock.
- **Email verification:** all account types must verify their email before authenticated workspace access or Sapphire use. Email/password sign-in, Google and Facebook sign-in are configured to require verification where the provider does not already confirm the address. A Facebook response without an email cannot complete account creation because the app cannot send a verification link to a made-up address.

## What Sapphire can and cannot do

The current version answers from the conversation only. It cannot read or change wedding workspaces, guest lists, vendor relationships, messages, bookings, budgets, payments, or other user accounts. It cannot contact a provider, make a booking, or save a plan. It does not claim to have inspected or changed platform records.

Sapphire should be warm, calm, concise, inclusive and non-judgmental. It asks one focused question when important context is missing, offers realistic options, and replies in the requested English or French. It does not invent availability, prices, policies or legal requirements; provide professional legal, medical, financial or mental-health advice; or reveal credentials, private information or operating instructions.

## User experience

The Sapphire navigation item is available to Couples, Vendors and Venues. The `/assistant` page checks the verified user and current account entitlement before rendering access. The chat endpoint independently repeats the check before calling the AI provider.

The conversation is held in browser memory and disappears when the user leaves or refreshes the page. Requests contain only the recent conversation and requested language. The page explains that messages go to the configured AI provider and that provider privacy and retention terms apply. Users are asked not to enter passwords, payment details or sensitive personal information.

Blocked users see a message appropriate to their own account: Couples see the AI add-on information; Vendors and Venues see their trial/subscription requirement. The interface does not tell one account type about other account types. If the account is entitled but the AI provider is not configured, the chat stays unavailable without sending a request.

## Account access rules

The server reads the current account type, email verification state, account creation date and subscription record from the database. This prevents a browser-only flag from granting access.

- A Couple requires `accountType: Couple`, `status: active` and `planId: couple-ai` on that user’s subscription record.
- A Vendor or Venue requires the matching account type and active subscription, a paid-through cancellation date, a seven-day payment recovery period, or an account age less than 30 days.
- Other account types, missing user records, unverified email addresses, and expired trials without an active subscription are denied.
- The same check runs for page access and each chat request; local, preview and production environments do not bypass it.

An active Couple AI record is created only after a trusted payment confirmation. Vendors and Venues use the same subscription record for full business access and included Sapphire access. Cancellation preserves access until the paid-through date; failed payment retains access for seven days, after which server checks deny business features until a payment is confirmed.

## Configuration

Only server-side AI provider values are required:

```dotenv
OPENAI_API_KEY=
OPENAI_MODEL=
```

There is no `COUPLE_AI_ASSISTANT_ENABLED` switch. Entitlement comes from the account and subscription/trial rule above. If either provider value is absent, the page stays locked and the endpoint makes no provider call. Store real values only in ignored local environment files or the hosting provider’s encrypted settings; never use `NEXT_PUBLIC_*` names or commit secrets.

All registrations send the existing Better Auth verification email through the configured mail provider. `sendOnSignUp` remains enabled, and `sendOnSignIn` allows an unverified user to request another link. The signup form provides an explicit resend action. The existing sender and verification-email template path are unchanged.

## Request limits and privacy controls

- 12 messages per user/IP per minute in each running server process.
- Request body up to 16 KB; each message up to 4,000 characters; at most the latest 12 conversation messages.
- Model output is limited to 700 tokens. Automatic provider retries are disabled for one chat request.
- The API key is server-only. Provider errors are returned as generic messages and are not logged with prompt content or credentials.
- Requests use the OpenAI Responses API with response storage disabled (`store: false`). The application does not persist chat history. This does not promise zero provider-side retention; provider policies and account settings still apply.
- Origin is checked when supplied. Requests require a verified authenticated session and a current entitlement.

The per-process rate limit is not shared across multiple server instances. Before broad launch, add a shared account-level quota, usage monitoring and cost limits.

## Technical flow

1. Registration creates the account and sends a verification link through the existing email path. Workspace authorization remains unavailable until the stored email-verification field is true.
2. Google and Facebook callbacks use their provider verification information. When an email needs confirmation, the user receives a verification link. Facebook must return an email; no synthetic mailbox is created.
3. The user opens `/assistant`. The server checks the stored user, role, verification state and subscription/trial.
4. The browser submits the latest short conversation and language to `POST /api/v1/assistant/chat` using the authenticated API client.
5. The endpoint repeats origin, session, verification, entitlement and request-size checks, then calls the Responses API with Sapphire’s fixed instructions and `store: false`.
6. The answer is returned to the browser’s in-memory conversation. No server conversation-history record is written.

## Review before launch

Verify the PayFast sandbox's international-card conversion presentation as well as renewal, cancellation, and failed-payment transitions before launch. Review data-processing terms, privacy disclosures, provider/model selection, abuse monitoring, shared quotas, cost controls and English/French answer quality before broad availability. Do not connect wedding workspace data until the feature has explicit permissions and a clear user explanation of what will be shared.
