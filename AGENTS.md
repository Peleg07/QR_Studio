# QR Studio project instructions

- Follow the user-provided QR Studio specification in the attached task.
- Implement real static QR payloads and genuinely decodable generated codes. Never substitute decorative mock QR patterns.
- Keep guest QR content, Wi-Fi credentials, logo processing, and scanner images local to the browser.
- Use strict TypeScript and separate payload generation, rendering, validation, export, and persistence.
- Keep the interface in English. Preserve Unicode in QR payloads and exports, including Hebrew content entered by users.
- Keep cloud features unavailable with a clear state when Supabase is unconfigured; never simulate success.
- Add meaningful tests for payload correctness, authorization, quotas, expiry, and QR decoding.
- Run lint, typecheck, relevant tests, and production build after significant phases.
- Document unresolved blockers and update IMPLEMENTATION_PLAN.md as work progresses.
- Do not deploy to production, create paid resources, or run destructive production database commands without explicit authorization.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
