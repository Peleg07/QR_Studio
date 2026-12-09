# QR Studio deployment

Production origin: **https://qr-studio.pelegl-dev.workers.dev/**. The owner authorized production deployment on 2026-12-09. The application is hosted as a Cloudflare Worker built with vinext, with Supabase Auth, PostgreSQL and private Storage.

## Configuration

Local values live in ignored `.env.local`:

| Variable | Use |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL; inlined into the browser and server builds. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public application key; inlined into the builds. |
| `SUPABASE_SECRET_KEY` | Server-only privileged key; required Worker secret. Never commit or expose in client code. |

`wrangler.jsonc` names the `qr-studio` Worker, requires `SUPABASE_SECRET_KEY`, enables Workers Logs, and disables preview URLs. Build and deploy from this repository with `npm run deploy:vinext`. The script builds with `.env.local`, then deploys the generated `dist/server/wrangler.json`. Do not pass the source `wrangler.jsonc` directly to Wrangler with `--skip-build`: its entry point is virtual until vinext builds it. Cloudflare secrets remain attached to the Worker across deployments. [Cloudflare secret configuration](https://developers.cloudflare.com/workers/configuration/secrets/).

### Switching to Cloudflare Git builds

The owner will connect `https://github.com/Peleg07/QR_Studio.git` to the existing `qr-studio` Worker after the first push. Use branch `main`, repository root `/`, build command `npm run build:vinext`, and deploy command `npx wrangler deploy --config dist/server/wrangler.json`. In **Settings → Build → Build variables and secrets**, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the same values used for the local build. These are build-time values, separate from Worker runtime bindings. Keep `SUPABASE_SECRET_KEY` as the existing Worker runtime secret; do not add it to Git or build variables. Do not use the default `npx wrangler deploy` command because it reads the source config's virtual entry point. [Cloudflare Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/).

Supabase Authentication → URL Configuration uses Site URL `https://qr-studio.pelegl-dev.workers.dev/` and these allowed redirects:

```text
https://qr-studio.pelegl-dev.workers.dev/api/auth/callback?next=/en/studio
https://qr-studio.pelegl-dev.workers.dev/api/auth/callback?next=/he/studio
https://qr-studio.pelegl-dev.workers.dev/api/auth/callback?next=/en/auth%3Fmode%3Dreset
https://qr-studio.pelegl-dev.workers.dev/api/auth/callback?next=/he/auth%3Fmode%3Dreset
```

The owner confirmed those settings. Google Cloud's authorized redirect URI is `https://yfjsyawcgklvywjubhql.supabase.co/auth/v1/callback`. [Supabase redirect guidance](https://supabase.com/docs/guides/auth/redirect-urls/).

## Applied production setup (2026-12-09)

- Supabase CLI connected to the intended **QR Studio** production project. Four migrations were applied in order. The first two create the application schema, RLS, atomic quota functions and private `qr-assets` bucket. The third grants SQL privileges needed before PostgREST can enforce RLS. The fourth installs `pg_cron` and `pg_net` and schedules cleanup daily at **03:00 UTC**.
- The cleanup function was deployed with `verify_jwt = false` and `withSupabase({ auth: 'secret' })`, so it checks the `sb_secret_*` key on the `apikey` header. The project URL and secret were stored in Supabase Vault without entering source control. A call with the secret returned HTTP 200 and no pending work; a call with the publishable key returned HTTP 401. The cron job is active.
- The vinext build and Wrangler dry run passed. The compiled client and server bundles contained the public URL and publishable key but did not contain the secret key. The production Worker was deployed, then redeployed with the original observability settings restored. The uploaded Worker bundle was about **3.1 MiB before gzip**.
- Read-only API checks confirmed five application settings rows with the secret key, a private Storage bucket, public preset reads, and denial of anonymous reads of protected tables. The production URL returned HTML for `/`, `/en`, `/he` and `/en/auth`; an unauthenticated upload request returned HTTP 401. The Worker secret remained present after deployment.

## Remaining verification

The 2026-12-09 UI release adds a session-aware account control to the shared header. Google OAuth initiation was checked locally against the Supabase authorize endpoint and the application callback URL. After deployment, sign in with a real Google account and confirm the header shows the account and sign-out control; this final OAuth round trip cannot be reproduced by the automated local run.

Real user flows have not yet been completed end to end: email confirmation, Google OAuth, password recovery, session refresh and logout. Authenticated RLS, suspension, administrator permissions, concurrent quota reservations, signed uploads, expiration and an actual scheduled cleanup execution also need verification. The upload rate limit is not database-atomic, file validation is not malware scanning, and account deletion needs a Storage cleanup flow. See [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) and [supabase/README.md](supabase/README.md).
