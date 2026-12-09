# QR Studio

QR Studio is a bilingual (English and Hebrew) web application for creating and scanning **static, decodable QR codes**. The guest editor runs in the browser: it prepares payloads, renders and checks the QR image, exports PNG/JPG/SVG/PDF, and stores selected designs locally. Camera frames, scanned images, Wi-Fi credentials and logo processing stay on the device. Account and hosted-file features use Supabase when configured.

## Architecture

| Layer | Responsibility | Main code |
| --- | --- | --- |
| Interface | Responsive editor, scanner, themes, English/Hebrew and RTL | `src/app/`, `src/components/`, `src/messages/` |
| QR engine | Typed payloads, presets, rendering, decoding and export | `src/lib/qr/`, `src/app/studio/studio.tsx` |
| Local data | Guest history and favorites in IndexedDB | `src/lib/storage/local.ts` |
| Authentication | Supabase browser/SSR clients, OAuth and email callback, session refresh | `src/lib/supabase/`, `src/app/api/auth/`, `src/proxy.ts` |
| Hosted files | Signed upload reservations, file validation, quota accounting, expiring links | `src/app/api/uploads/`, `src/app/files/`, `supabase/migrations/` |
| Cleanup | Expired files and abandoned uploads | `supabase/functions/cleanup-files/`, `supabase/migrations/202612090002_cleanup_schedule.sql` |
| Hosting | Next.js 16 application built for Cloudflare Workers with vinext | `vite.config.ts`, `wrangler.jsonc` |

Guest QR content does not pass through the server. Hosted uploads are a separate opt-in flow: the server authenticates the user and reserves quota in PostgreSQL, issues a signed URL for the private `qr-assets` bucket, validates uploaded bytes before publication, and serves a short-lived signed download URL. Supabase Row Level Security restricts user data; privileged operations use a server-only secret key. The scheduled cleanup function removes expired files and releases quota.

## Local development

Requires Node.js 22 and npm.

```powershell
npm ci
npm run dev
```

Open `http://localhost:3000/en/studio` or `http://localhost:3000/he/studio`; the scanner is at the corresponding `/scanner` route. Guest features work without cloud credentials. For account and hosted-file development, copy `.env.example` to `.env.local` and set the Supabase project URL, publishable key and server-only secret key. `.env.local` is ignored by Git. Never put the secret key in a `NEXT_PUBLIC_` variable.

## Verification and deployment

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run build:vinext
```

Browser checks are in `tests/e2e/` and run with `npm run e2e`. Cloudflare Workers uses the generated `dist/server/wrangler.json`; `npm run deploy:vinext` builds and deploys to the configured Worker and therefore changes live traffic. See [DEPLOYMENT.md](DEPLOYMENT.md) for the production configuration and verification record, [supabase/README.md](supabase/README.md) for database and cleanup setup, and [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for remaining work.

## Current limits

The production integration is being verified. Authenticated RLS, concurrent quota behavior, full browser OAuth/recovery flows and hosted uploads still need end-to-end checks with real users. File signatures and structural validation do not replace malware scanning. The application rate limit is not database-atomic, and account deletion needs a Storage cleanup flow before it is enabled.
