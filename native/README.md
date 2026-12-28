# Optional Amplify Gen 3 schedule feed

BenchShare remains static and offline by default. This folder is an opt-in backend sketch for an operator-managed PostgreSQL feed. It contains only fixed synthetic times. Never put bookings, identities, queue tickets, notes, or real operational schedules here.

## Activation

The example `amplify.jsonc` is the minimal Gen 3 backend configuration for review. Gen 3 backend documentation describes its managed PostgreSQL database as the backend data store. It is not deployed or locally initialized. Follow the locally installed toolkit's `backend-local-setup.md` and `backend-start.md` flow in the app checkout, then create an official tracked migration with `aws amplifygen3 local migration create --description "create synthetic schedule windows"` and place the SQL from `migrations.sql` in that generated file. Run `aws amplifygen3 local run` and `aws amplifygen3 local migration apply`. The migration is the operator-controlled update path: publish changes only through a new reviewed migration. Do not add client inserts or update policies.

To activate cloud access, an authorized operator must separately deploy a preview backend, validate it, and only then consider production. This repository task did not initialize, deploy, or call AWS. Gen 3 backend resources incur usage-based charges. Basic's limited database allowance is not a guarantee of zero cost; check current AWS pricing and account limits before deployment, keep overages disabled, and remove unused backends using the documented lifecycle process.

## Export CSV

Node 24, no extra packages. The tool accepts only a URL whose host is a subdomain of `backend.amplify.app`, HTTPS, with no credentials, port, or path. Set `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` in the environment. The publishable key is client-safe, but still avoid logging it. The tool performs a read-only GET to the documented unversioned Data API endpoint `/rest/schedule_windows?select=starts_at%2Cends_at&order=starts_at.asc&limit=25` and sends `apikey`.

`node native/export-windows.mjs --fixture` uses the committed synthetic fixture without network access. Live mode writes CSV to stdout. It validates the fetched rows through `globalThis.BenchPlan.parse` from `../public/plan.js`, then prints canonical `start,end` rows. Errors go to stderr and return nonzero. There are no admin credentials or caller-supplied URLs.

The local toolkit endpoint documentation says `/rest/<table>` uses PostgREST-compatible query parameters, with `apikey` on every request. Publishable key alone is the anonymous role, and policies in the same migration combine grants with RLS. Only the two time columns of rows marked published can be read anonymously. The exporter asks for one extra row so it can reject schedules with more than 24 openings instead of truncating. The table is restricted to fictional data.

## Limitations

The static app does not call the backend and has no live synchronization UI. The exporter only produces an importable CSV. This avoids introducing runtime network behavior into the standalone fallback. The JSONC example uses the Gen 3 backend database shape described by local toolkit references, but this optional sketch has not been run against the CLI, Docker, or AWS. Confirm the exact CLI version's config validation and migration workflow before any deployment. The [Basic allowance](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html) includes 100 BCU-hours per backend and up to 1 GB-month of database storage per branch, with an account cap of 2 GB-months. The production build uses none of this database capacity. Keep this optional configuration separate from the static deployment.

