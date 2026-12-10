# Project scripts

This page is the reference for commands exposed by `package.json`. Run commands from the web project root. On Windows, use `npm.cmd`.

## Environment and safety

Database-changing commands require an explicit environment:

```powershell
npm.cmd run <command> -- --env development
npm.cmd run <command> -- --env staging
```

Use `--env production` only after confirming the printed database target and taking a verified backup. Staging commands read `.env.staging`; production commands read `.env.production`; development commands read `.env.local`. Never place credentials in this document.

## Application commands

| Command      | How to run               | Purpose                                                                                                |
| ------------ | ------------------------ | ------------------------------------------------------------------------------------------------------ |
| `dev`        | `npm.cmd run dev`        | Starts the Next.js development server.                                                                 |
| `build`      | `npm.cmd run build`      | Creates a production application build.                                                                |
| `build:demo` | `npm.cmd run build:demo` | Runs the production build with browser-only demo data enabled. The end-to-end suite uses this command. |
| `start`      | `npm.cmd run start`      | Starts a previously created production build.                                                          |

## Administration and data operations

| Command                 | How to run                                                                      | Purpose and cautions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `admin:set`             | `npm.cmd run admin:set -- admin@example.com --env development`                  | Grants the explicit `SuperAdmin` platform role to an existing Better Auth user. It does not create an account.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `admin:role`            | `npm.cmd run admin:role -- grant Support support@example.com --env development` | Grants or revokes one platform staff role. Supported roles are `SuperAdmin`, `PlatformAdmin`, `Support`, `Verification`, `Operations`, and `Finance`.                                                                                                                                                                                                                                                                                                                                                                                       |
| `media:cleanup`         | `npm.cmd run media:cleanup -- --env development`                                | Deletes vendor GridFS image files older than 24 hours that are not referenced by a vendor profile. Back up production before use.                                                                                                                                                                                                                                                                                                                                                                                                           |
| `migrate:currency`      | `npm.cmd run migrate:currency -- --env staging`                                 | Dry-runs the user-currency preference lock migration. Add `--apply` only after reviewing the printed counts. It preserves currency markers and all monetary amounts; it does not convert values or fetch exchange rates.                                                                                                                                                                                                                                                                                                                    |
| `seed:vendors`          | `npm.cmd run seed:vendors -- --env development --dry-run data/us-data.json`   | With `--dry-run`, reads the selected database to preview planned inserts, updates, unchanged records and protected skips without writes, index changes or media downloads. Remove `--dry-run` to apply. Select an explicit country file such as `data/us-data.json` or `data/za-data.json`; the original combined `data/data.json` remains supported. The selected environment file must allow the script to read the database. |
| `generate:country-data` | `npm.cmd run generate:country-data`                                             | Regenerates `data/country-regions.json` from the downloaded country-region reference and creates any missing two-letter country seed files as empty arrays. Existing country files are preserved so verified business records are not overwritten. The reference is [country-region-data](https://raw.githubusercontent.com/country-regions/country-region-data/master/data.json); save it as `.tmp-country-region-data.json` before running this command.                                                                                  |

Platform authority now comes only from the stored `platformRoles` array. Do not infer platform access from an account's customer-facing role field.

## Quality and test commands

| Command              | How to run                       | Purpose                                                                                    |
| -------------------- | -------------------------------- | ------------------------------------------------------------------------------------------ |
| `format`             | `npm.cmd run format`             | Formats project files with Prettier.                                                       |
| `format:check`       | `npm.cmd run format:check`       | Checks formatting without changing files.                                                  |
| `check:lines`        | `npm.cmd run check:lines`        | Finds tracked source and documentation files over the 1,000-line limit.                    |
| `test:authorization` | `npm.cmd run test:authorization` | Runs route, workspace, wedding-access, and platform-permission tests.                      |
| `test:api`           | `npm.cmd run test:api`           | Runs API contracts, validation, pagination, support, pricing, and metadata tests.          |
| `test:i18n`          | `npm.cmd run test:i18n`          | Checks English/French catalog parity and fixed UI translation coverage.                    |
| `test:ops`           | `npm.cmd run test:ops`           | Tests operational script argument and environment handling.                                |
| `test:auth`          | `npm.cmd run test:auth`          | Tests country and currency validation, registration, social registration, and user models. |
| `test:unit`          | `npm.cmd run test:unit`          | Runs all unit test groups above.                                                           |
| `test:e2e`           | `npm.cmd run test:e2e`           | Builds demo mode and runs Playwright browser tests.                                        |
| `test:all`           | `npm.cmd run test:all`           | Runs the full static/unit validation stage and the production-like browser stage.          |
| `typecheck`          | `npm.cmd run typecheck`          | Runs the TypeScript compiler without emitting files.                                       |
| `validate`           | `npm.cmd run validate`           | Runs formatting, line limits, unit tests, type checking, and the production build.         |

## Internal script files

- `scripts/environment.mjs` reads the explicitly selected environment and is used by database commands; it is not a standalone package command.
- `scripts/test-all.mjs` coordinates `validate` and `test:e2e` and reports the combined result.
- `scripts/check-file-lines.mjs` implements `check:lines`.
- `scripts/build-demo.mjs` implements `build:demo`.
- `scripts/set-system-admin.mjs`, `scripts/manage-platform-role.mjs`, `scripts/cleanup-orphaned-media.mjs`, and `scripts/seed-vendors.mjs` implement the operational commands listed above.

### Seeded business logos

Preview a seed against development before applying it:

```powershell
npm.cmd run seed:vendors -- --env development --dry-run data/us-data.json
npm.cmd run seed:vendors -- --env development data/us-data.json
```

The preview connects to the selected database with read access and compares its existing vendor and claim records with the input file. It does not change indexes, write records, or download logos. Counts describe the database at preview time; they can differ if records change before applying. A preview defers logo downloads, so any planned media update is provisional until apply. Confirm the printed environment and database name before proceeding. Use staging or production only when explicitly intended and with the correct environment credentials.

Add an explicit HTTPS image URL to a vendor record before seeding:

```json
"logoSourceUrl": "https://example.com/path/to/approved-logo.png"
```

The seed command accepts only JPG, PNG, WebP, or SVG files up to 5 MB. It records the source URL, stores the image in the existing public vendor-media collection, and writes the resulting `/api/v1/media/...` URL into `profileImage`. Re-running the command with unchanged input leaves unchanged records alone and reports them as `Matched without changes`. It does not scrape arbitrary page HTML or use a website favicon automatically. A platform operator must review and approve each direct logo URL before running the seed command.

Country data files are kept at the project root using the pattern `<iso-alpha-2-lowercase>-data.json`, for example `za-data.json`, `us-data.json`, `cd-data.json`, `zm-data.json`, `zw-data.json`, `ng-data.json`, and `fr-data.json`. `data/country-regions.json` contains the 249 country records and their principal subdivisions. Empty country files are intentional until verified business profiles are researched and added; the system does not fabricate vendor listings. The seed command derives the expected country code from the filename and rejects a profile with a different ISO `countryCode`. The combined `data.json` remains available for compatibility.

### Seeded business identity and duplicate retirement

A seed source URL is editable metadata, not listing identity. Keep the existing
seed key in the curated input when renaming or moving a business. Legacy seed
rows first match by normalized country, business name and service area; ambiguous
or account-owned profiles are skipped, never overwritten. A unique database
index makes re-running the same seed key safe. Imports preserve existing photos.

For the six October duplicate pairs only:

1. Run the read-only check: `node scripts/retire-october-vendor-duplicates.mjs --env production`.
   Review every hold. Verify the database backup and check for other operational
   dependencies before applying. MongoDB production must support transactions.
2. Deploy the claim guard first. Confirm a hidden or retired listing cannot be
   newly claimed or approved and an eligible listing still accepts claims.
3. Only then run the same command with `--apply --claim-guard-deployed`. The script
   rechecks the 12 known IDs, source history, ownership, and claims, holds
   ambiguous pairs, saves the two original records per affected pair, and
   retires the duplicate without deleting it. Do not use the general seed script
   to clean up duplicates.
4. Independently verify one visible card per completed pair, the surviving
   detail page, and the retired ID's claim behavior. Keep the rollback snapshots
   until verification is complete. If rollback is needed, restore only these
   recorded fields in a transaction after checking for later changes; never
   overwrite new business activity.
