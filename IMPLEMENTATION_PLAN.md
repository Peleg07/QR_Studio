# QR Studio implementation plan

The user-provided specification is the feature source of truth. This file records what is implemented and what still needs evidence. The owner asked to pause the QA subagent and minimize repeated test runs.

## Implemented

- Guest QR creation with typed static payloads, real preview decoding, browser exports, scanner, local history and favorites, an English interface and Unicode payload support; old Hebrew routes redirect to English.
- Supabase SSR clients and Next.js 16 `proxy.ts` session refresh, Google-only sign-in UI and OAuth callback exchange.
- PostgreSQL schema with RLS, administrator and suspension checks, atomic storage reservations and private `qr-assets` bucket.
- Signed upload initialization, validation, publication, expiring file access, deletion and abandoned-upload cleanup.
- Cloudflare Workers build through vinext, CI checks, and a targeted `fflate` override resolving the five initial moderate dependency findings.
- Signed-in account menu, profile route, and account-backed QR saving through the existing `qr_codes` table and RLS. Guest history remains local; Wi-Fi credentials are excluded from account saving.
- Studio content type selector uses a styled, keyboard-accessible selection list; the website URL field follows the same input styling.
- Studio content type selection is restricted to listed types, Live Preview scales down with the viewport, app content uses a consistent system sans font, and home sections reveal on scroll with reduced-motion support.

## Production integration on 2026-12-09

- The owner configured the production Supabase project and Cloudflare account and authorized production deployment.
- Four migrations were applied to the correct Supabase project. A missing table-grant defect exposed by live PostgREST checks was fixed in the third migration. The fourth schedules cleanup daily at 03:00 UTC.
- The cleanup Edge Function was deployed and accepted the project secret while rejecting the publishable key. The cron job is active and its credentials are stored in Vault.
- The Cloudflare Worker was deployed to `https://qr-studio.pelegl-dev.workers.dev/`. The source configuration requires the server secret, enables observability and disables preview URLs. The secret was absent from compiled bundles and remained configured after deployment.
- Live guest and unauthenticated route checks passed. Local vinext build, Wrangler dry run, TypeScript, lint, unit tests and npm audit passed at the recorded checkpoints. See `DEPLOYMENT.md` for the exact results.

## Remaining work

UI revision (2026-12-10): the owner selected an English-only interface and Google-only sign-in. The header now has a two-state circular sun/moon control, outlined navigation actions and no language control. The sign-in screen uses a centered minimal Google card. Unicode QR content, including Hebrew text entered by users, remains supported.

UI refresh (2026-12-09): the shared sticky header appears on every route, including authentication, studio and scanner. Language and theme are explicit buttons. The header now reads the Supabase browser session and displays the signed-in account with a sign-out action. The landing page, studio, scanner and account screens use a unified visual system inspired by [Forge SaaS Starter](https://21st.dev/@panto/templates/forge-saas-starter-landing-page). The landing hero generates a genuine QR code in the browser instead of using a decorative pattern. Desktop, mobile Hebrew, theme switching, navigation and OAuth initiation were checked locally. A real Google login and post-login state still require owner-driven browser verification.

1. Complete live Google OAuth, session expiration and logout checks with real accounts.
2. Verify authenticated RLS, suspended accounts and administrator access with distinct users. Test concurrent quota reservations against PostgreSQL.
3. Exercise a signed file upload, invalid-file rejection, expiring file access, deletion and an actual scheduled cleanup execution.
4. Before broad public uploads, add malware scanning and a database-atomic request rate limit. Implement account deletion with Storage cleanup before removing the Auth user.
5. Verify the new account menu and cross-device saved QR list with a real Google account. Uploaded image and document assets expire after 30 days; saved QR design rows currently have no expiry.

No further QA agent runs are planned until the owner asks to resume them. Changes should be committed and pushed to `https://github.com/Peleg07/QR_Studio.git` in reviewable units.
