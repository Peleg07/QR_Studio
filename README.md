# QR Studio

QR Studio is an English-language web application for creating and scanning **static, decodable QR codes**. The guest editor runs in the browser: it prepares payloads, renders and checks the QR image, exports PNG/JPG/SVG/PDF, and stores selected designs locally. Camera frames, scanned images, Wi-Fi credentials and logo processing stay on the device. Account and hosted-file features use Supabase when configured.

## Architecture

| Layer | Responsibility | Main code |
| --- | --- | --- |
| Interface | Responsive editor and scanner with light/dark themes | `src/app/`, `src/components/`, `src/messages/` |
| QR engine | Typed payloads, presets, rendering, decoding and export | `src/lib/qr/`, `src/app/studio/studio.tsx` |
| Local data | Guest history and favorites in IndexedDB | `src/lib/storage/local.ts` |
| Authentication | Google OAuth via Supabase browser/SSR clients and session refresh | `src/lib/supabase/`, `src/app/api/auth/`, `src/proxy.ts` |
| Hosted files | Signed upload reservations, file validation, quota accounting, expiring links | `src/app/api/uploads/`, `src/app/files/`, `supabase/migrations/` |
| Cleanup | Expired files and abandoned uploads | `supabase/functions/cleanup-files/`, `supabase/migrations/202612090002_cleanup_schedule.sql` |
| Hosting | Next.js 16 application built for Cloudflare Workers with vinext | `vite.config.ts`, `wrangler.jsonc` |

### System overview

```mermaid
flowchart LR
    User[Visitor or signed-in user] --> Browser[Browser: QR editor and scanner]
    Browser -->|Page and API requests| Worker[Cloudflare Worker: Next.js application]
    Browser -->|Guest QR, scan, export| Local[Local browser processing and IndexedDB]
    Browser -->|Sign-in and session| Auth[Supabase Auth]
    Worker -->|Session checks and privileged file API| Auth
    Worker -->|Metadata, RLS and quota RPCs| DB[(Supabase PostgreSQL)]
    Browser -->|Signed file upload| Storage[Supabase private Storage]
    Worker -->|Validation and signed file access| Storage
    Auth -->|Google identity request| Google[Google Cloud OAuth]
    Google -->|Identity result| Auth
    Cron[Supabase scheduled job] --> Cleanup[Supabase cleanup Edge Function]
    Cleanup --> DB
    Cleanup --> Storage
```

The QR payload, camera image and guest history stay in the browser. Google Cloud handles identity during Google sign-in; Supabase Auth owns the application session. The Worker keeps its Supabase secret key server-side, while the browser uses only the publishable key.

### Google sign-in and session

```mermaid
sequenceDiagram
    actor User
    participant Browser
    participant Supabase as Supabase Auth
    participant Google as Google Cloud OAuth
    participant Worker as Cloudflare Worker
    User->>Browser: Choose Google sign-in
    Browser->>Supabase: Start OAuth with app callback URL
    Supabase->>Google: Redirect to Google consent
    Google-->>Supabase: Return identity to Supabase callback
    Supabase-->>Browser: Redirect with one-time code
    Browser->>Worker: GET /api/auth/callback with code
    Worker->>Supabase: Exchange code for session
    Supabase-->>Worker: Session tokens
    Worker-->>Browser: Set session cookies and redirect
    Browser->>Worker: Later page or API request
    Worker->>Supabase: Refresh or verify session as needed
```

The application sign-in screen offers Google only. The OAuth callback exchanges the one-time code for a Supabase session.

### Hosted file lifecycle

```mermaid
sequenceDiagram
    actor User
    participant Browser
    participant Worker as Cloudflare Worker
    participant DB as Supabase PostgreSQL
    participant Storage as Private Storage
    participant Cleanup as Scheduled cleanup
    User->>Browser: Select a file to host
    Browser->>Worker: Request upload reservation
    Worker->>DB: Check user and reserve quota atomically
    Worker-->>Browser: Return signed upload URL
    Browser->>Storage: Upload directly with signed token
    Browser->>Worker: Finalize upload
    Worker->>Storage: Download and validate bytes
    Worker->>DB: Publish metadata and commit quota
    Worker-->>Browser: Return stable /files/{id} URL
    User->>Worker: Open hosted file URL
    Worker->>DB: Check publication and expiration
    Worker->>Storage: Create short-lived download URL
    Worker-->>User: Redirect to signed download
    Cleanup->>DB: Find expired or abandoned records
    Cleanup->>Storage: Delete matching objects
    Cleanup->>DB: Release quota and mark records
```

Guest QR content does not pass through the server. Hosted uploads are a separate opt-in flow: the server authenticates the user and reserves quota in PostgreSQL, issues a signed URL for the private `qr-assets` bucket, validates uploaded bytes before publication, and serves a short-lived signed download URL. Supabase Row Level Security restricts user data; privileged operations use a server-only secret key. The scheduled cleanup function removes expired files and releases quota.

Signed-in users can explicitly save non-Wi-Fi QR designs to their account and view or delete them from Profile. These designs are stored in `qr_codes` under Row Level Security; local guest designs remain on the device. Hosted image and document files expire after 30 days, while saved design records have no automatic expiry.

## Local development

Requires Node.js 22 and npm.

```powershell
npm ci
npm run dev
```

Open `http://localhost:3000/en/studio`; the scanner is at `/en/scanner`. Old `/he` links redirect to their English equivalents. The interface is English-only, while QR payloads still support Unicode content. Guest features work without cloud credentials. For account and hosted-file development, copy `.env.example` to `.env.local` and set the Supabase project URL, publishable key and server-only secret key. `.env.local` is ignored by Git. Never put the secret key in a `NEXT_PUBLIC_` variable.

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

The production integration is being verified. Authenticated RLS, concurrent quota behavior, full browser Google OAuth and hosted uploads still need end-to-end checks with real users. File signatures and structural validation do not replace malware scanning. The application rate limit is not database-atomic, and account deletion needs a Storage cleanup flow before it is enabled.
