# Business model

Yes Planner supports couples, individual wedding professionals, and venues. Local PayFast sandbox billing is being introduced for Vendor and Venue accounts, while production billing and full paid-feature enforcement remain unavailable.

## Current application

The local billing work gives Vendors and Venues a 30-day trial from account creation, then a $10/month plan price. PayFast requires the recurring charge to be set in ZAR, so the sandbox uses an explicit environment-configured ZAR amount and makes no application-side currency conversion. Couples' AI assistant is planned at $5/month, but it is not built and cannot currently be purchased. Account roles and profile presence are not proof of a paid subscription.

## Future direction

Future paid capabilities should be granted through explicit subscription state and capability checks, rather than comparing display names or assuming that a profile is paid. The current subscription work controls marketplace listing visibility after a Vendor or Venue trial; it does not yet provide a complete organisation billing or entitlement system.

See [subscriptions](../domains/subscriptions.md), [multi-tenancy](../architecture/MULTI_TENANCY.md), and [the roadmap](ROADMAP.md).
