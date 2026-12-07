# TODO: production readiness

Audit of 2026-12-07. Ordered by priority; each item is meant to be one small PR. Build, lint and `tsc` pass today, but there are no tests.

- [x] Stop `attachImage` from deleting blobs it has not verified: it called `del(input.url)` before checking the kind and draft ownership, so any verified artist could delete another artwork's registered photo (`src/app/works/actions.ts`).
- [ ] Bind uploads to the right place: `/api/blob-upload` lets the client pick any pathname (it should require `artworks/<artworkId>/`), and `attachImage` accepts any `*.blob.vercel-storage.com` host instead of only this project's store (`src/app/api/blob-upload/route.ts`, `src/app/works/actions.ts`).
- [ ] Harden photo download in `attachImage`: stream with a byte cap instead of buffering the whole body before the 15 MB check, verify JPEG/PNG/WebP magic bytes server-side, and keep `MAX_PHOTO_BYTES` in one shared place (it is defined 3 times: `src/app/works/actions.ts`, `src/app/api/blob-upload/route.ts`, `src/app/works/[id]/photo-slot.tsx`).
- [ ] Fix `npm audit` findings (2 critical, 7 high): upgrade `next` past 16.3.6 to a patched release and update `@vercel/blob` / transitive `zod`, `undici`, `cross-spawn`; re-run build after (`package.json`, `package-lock.json`).
- [ ] Add a test runner (Vitest) with a `test` script and unit tests for the hash chain: `canonical()` key ordering, `computeContentHash`/`computeEventHash` stability, and `verifyIntegrity` catching each tamper case (`src/lib/canonical.ts`, `src/lib/provenance.ts`).
- [ ] Add a per-IP limit to `requestLogin`: today the limit is only per email address, so one client can trigger unlimited emails to different addresses (`src/app/login/actions.ts`, `src/lib/auth.ts`).
- [ ] Fail fast on missing config in production: `appUrl()` silently falls back to `http://localhost:3000`, which would put localhost links in login emails (`src/lib/auth.ts`); unit-test it together with `isValidEmail`/`normalizeEmail`.
- [ ] Add security headers in `next.config.ts` (frame-ancestors / X-Frame-Options, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, a basic CSP allowing the Blob image host).
- [ ] Clean up expired auth rows: `getCurrentUser` leaves expired sessions in place and `LoginToken` rows are never pruned (`src/lib/auth.ts`); delete on read and add a prune helper.
- [ ] Replace the create-next-app README with real setup docs (Postgres/Prisma migrate, Blob, Resend) and add a committed `.env.example` listing `DATABASE_URL`, `DIRECT_URL`, `APP_URL`, `ADMIN_EMAILS`, `RESEND_API_KEY`, `EMAIL_FROM`, `BLOB_READ_WRITE_TOKEN` (needs a `!.env.example` exception in `.gitignore`).
- [ ] Add a GitHub Actions workflow running `npm ci`, lint, `tsc --noEmit`, tests and `next build` with placeholder env vars (`.github/workflows/ci.yml`).
