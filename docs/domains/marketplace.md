# Marketplace

The marketplace displays published business profiles and supports search, filters, profile pages, and portfolio browsing. A listing can be connected to an authenticated business account through an administrator-reviewed claim.

A registered vendor's own published card is hidden from couples until Better Auth verifies the account email. Verification is checked when reading marketplace listings, individual profiles, and connection-request targets. It does not republish a manually unpublished card. Verified vendors can complete their profile through onboarding without a separate listing or claim action. Unclaimed seeded listings remain visible. Approval of a vendor claim waits for email verification, so the original listing stays visible while the claim is pending.

Public profile content is intentionally different from private wedding documents. The current media route serves vendor-profile images that have explicit public visibility. Do not reuse it for contracts, invoices, or other private wedding documents.

Search and directory lists must use the shared pagination contract and stable ordering. See [API conventions](../api/API_CONVENTIONS.md).

Unclaimed, ownerless seeded listings without a cover photo show the bundled illustrative cover for their first saved service on both the marketplace card and public profile. Other is used when that first service has no matching category. Remaining recognised services can appear, in order, as a distinct, labelled Service examples gallery. Real vendor photos remain in Selected work and take precedence for the cover. Generated images are display-only and never saved as vendor media.
