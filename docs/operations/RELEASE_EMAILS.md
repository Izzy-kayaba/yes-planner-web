# Release emails

Yes Planner uses the package version for release announcements. The Vercel build bundles `release-notes.json`. An empty English list makes a deployment silent. The job uses the notes from the deployment it verifies on the production domain.

## Prepare a release

1. Update the package and lockfile with `npm version <next-version> --no-git-tag-version`. Use a new numeric major, minor or patch version for every announcement, including announced hotfixes.
2. Set `release-notes.json` to that exact version. Add one to twelve English entries under `en`. Each entry has `type` (`feature`, `improvement`, or `fix`), `change` (what users will notice), `benefit` (why it helps), and `audiences` (one or more of `couple`, `vendor`, `venue`). Keep internal notes out of this file. Keep each sentence between 8 and 240 characters. Add `fr` with matching categories, audience assignments and order for a French version. French recipients get English if a French translation is absent.
3. Review the actual user-facing copy. Keep commit messages, internal tickets and security details out of the notes. Leave the English list empty when a deployment should have no announcement. A version already admitted, an older version, and an English note list reused from a previous campaign are skipped.
4. Run the local preview and the release tests. The preview prints the subject, HTML and text from the bundled file. It uses no database or mail provider.

```powershell
node --disable-warning=ExperimentalWarning --experimental-strip-types scripts/preview-release-email.mjs en couple
npm.cmd run test:release
```

Set `RELEASE_TEST_MONGOD` to the installed `mongod` binary to include the MongoDB integration case. The test starts a disposable loopback instance and captures all outgoing API calls. It does not load application environment files.

## Wire Production

Deploy the routes with `RELEASE_EMAILS_ENABLED=false` as part of an approved rollout. Configure the following values on the Yes Planner project's **Production** environment.

- Expose Vercel's system environment variables. Set `RELEASE_EMAIL_VERCEL_PROJECT_ID` to the project ID and `RELEASE_EMAIL_VERCEL_TEAM_ID` to the owning team ID where applicable. Use a scoped `RELEASE_EMAIL_VERCEL_API_TOKEN` able to read the deployment and the `www.yes-planner.com` alias. The worker also fetches the identity endpoint from that production domain and checks both IDs.
- Subscribe to **Deployment Promoted** for that project at `https://www.yes-planner.com/api/v1/release-emails/vercel`. Save its signing secret as `RELEASE_EMAIL_VERCEL_WEBHOOK_SECRET`. Vercel build and preview events cannot admit a campaign. [Vercel webhook documentation](https://vercel.com/docs/webhooks)
- Generate distinct random secrets for `CRON_SECRET` and `RELEASE_EMAIL_OPERATOR_SECRET`. On a Vercel plan supporting one-minute schedules, set `RELEASE_EMAIL_VERCEL_CRON=true` to register the schedule from `vercel.ts`. Otherwise leave it unset and use an authenticated scheduler to issue a GET to `https://www.yes-planner.com/api/v1/release-emails/worker` with `Authorization: Bearer <CRON_SECRET>` every minute. [Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing)
- Keep the existing verified `AUTH_EMAIL_FROM` and `RESEND_API_KEY`. If that key is send-only, set `RELEASE_EMAIL_SUPPRESSION_API_KEY` to a separate key that can list the same Resend team's suppressions. The worker waits when the list cannot be read. The release template is rendered from code in Verdana and sends HTML and plain text in one request, so it needs no hosted template ID. [Resend suppression API](https://resend.com/docs/api-reference/suppressions/list-suppressions)
- Set a Resend webhook on `https://www.yes-planner.com/api/v1/release-emails/resend` for `email.sent`, `email.delivered`, `email.suppressed`, `email.failed` and `email.bounced`. Store its signing secret in `RELEASE_EMAIL_RESEND_WEBHOOK_SECRET`. The signed events reconcile delivery records using the provider message ID, recipient fingerprint and release-delivery tag. [Resend webhook verification](https://resend.com/docs/webhooks/verify-webhooks-requests)
- Supply any real-domain QA accounts in `RELEASE_EMAIL_EXCLUDED_ADDRESSES` as a comma-separated list. Registered couples, vendors and venues with a verified email can opt in from **Settings → Notifications**. Existing accounts start opted out unless they have expressly enabled the preference. Disabled accounts, seeded listings, accounts marked as test, and non-deliverable test domains are excluded.

## Keep the full notes private

Keep the full notes in a private channel or configure separate owner delivery. Do not commit them to the repo. For owner email, set `RELEASE_EMAIL_OWNER_USER_ID` to the verified owner's MongoDB user ID and `RELEASE_EMAIL_OWNER_ADDRESS` to that same account's verified email. Put the **full** notes, not just the admin items, in the server-only `RELEASE_EMAIL_OWNER_NOTES_JSON` using `{ "version": "...", "en": [...], "fr": [...] }`. The entries use `type`, `change`, and `benefit` without audience tags. The version must match the campaign. The exact verified account must opt in and pass exclusions and suppression checks. Without a valid match and private copy, no private message is sent. Staff accounts are excluded from customer campaigns. Private notes are never included in operator previews or previews sent to test inboxes. The worker does not resume queued campaigns from the older, unsegmented format.

## Preview, test and monitor

Use this operator endpoint from an authorised workstation with its secret in the process environment. The preview reads recipient counts and returns the rendered email. It creates no campaign and sends no message.

```powershell
$releaseOperator = 'https://www.yes-planner.com/api/v1/release-emails/operator'
$releaseHeaders = @{ Authorization = "Bearer $env:RELEASE_EMAIL_OPERATOR_SECRET" }
Invoke-RestMethod -Uri $releaseOperator -Headers $releaseHeaders -Method Post -ContentType application/json -Body '{"mode":"preview","language":"en","audience":"couple"}'
```

For an approved delivery check, set `RELEASE_EMAIL_TEST_ENABLED=true` and populate `RELEASE_EMAIL_TEST_ALLOWLIST` with explicit dedicated test addresses such as a Resend simulator address. With valid notes bundled, submit mode `test` with `recipient`, an explicit customer `audience`, and optional `language`. It rejects registered account addresses and attempts each version, notes, language and address combination once. Preview and staging runtimes cannot send, and test mode is separate from bulk mode.

The operator endpoint accepts `{"mode":"counts","version":"0.2.0"}` to inspect aggregate records. Vercel worker logs include counts for queued, accepted, failed, skipped and uncertain. Accepted counts reflect provider acceptance and may move to failed or skipped as delivery events arrive. Each worker sends individually at a bounded pace and backs off on explicit rate-limit responses. An uncertain response, including a worker interruption mid-send, stays held until authenticated provider evidence resolves it. Use the Resend dashboard to investigate unresolved records by delivery tag. Do not manually requeue an uncertain record based on an expired 24-hour idempotency key. [Resend idempotency](https://resend.com/changelog/idempotency-keys)

## Enable or pause

- Set `RELEASE_EMAIL_BASELINE_VERSION` to the version already live. Set `RELEASE_EMAILS_START_AT` to the activation instant in UTC ISO 8601 format. Keep this baseline and cutoff across ordinary releases. They exclude old builds, old promotions, and older version numbers.
- Turn on `RELEASE_EMAILS_ENABLED` only for Production, with the scheduler and both webhooks in place. Apply it to a build with an intentional new version above the baseline and approved notes. A campaign can start only after the signed event arrives and the matching deployment is serving production. A rollback never restarts an older campaign.
- Pause immediately with `{"mode":"pause","paused":true}` sent to the operator endpoint. An already in-flight provider request may complete. Send `{"mode":"pause","paused":false}` to resume. To disable bulk sending for subsequent deployments, set `RELEASE_EMAILS_ENABLED=false` and `RELEASE_EMAIL_VERCEL_CRON=false`.
