# Progress

## 2026-12-07: audit + TODO item 1 (attachImage blob deletion)

**Audit baseline** (with placeholder `DATABASE_URL`/`DIRECT_URL` in the shell only): `npm ci` OK, `npx tsc --noEmit` OK, `npm run lint` OK, `npm run build` OK. No test runner or tests exist. `npm audit`: 16 vulnerabilities (2 critical incl. direct `next`, 7 high), tracked in TODO.md. No secrets, `.env` files or binaries are committed (`.env*` is gitignored).

**Done:** `attachImage` in `src/app/works/actions.ts` used to call `del(input.url)` as its rejection path before validating the image kind, and also when the caller did not own the draft. Because the URL check only required the path `/artworks/<artworkId>/`, a verified artist could pass another artist's registered artwork id and photo URL and have the server delete that photo from Blob, breaking the public record. Now:
- the input shape is type-checked (server actions are public endpoints);
- kind, URL (https, Blob host, artwork folder, no query/hash) and draft ownership are all checked **before** anything can be deleted;
- the normalized `parsedUrl.href` is what gets fetched, stored and deleted;
- a URL already referenced by any `ArtworkImage` row is refused and never deleted.

**Verified:** `npx tsc --noEmit` (exit 0), `npm run lint` (exit 0), `npm run build` (exit 0, all 13 routes). No automated test added: the repo has no test runner yet (TODO item "Add a test runner"); once Vitest exists, the validation steps could be pulled into a pure helper and unit-tested.

**Open:**
- The Blob host check still accepts any Vercel Blob store and the upload route does not bind the pathname to the artwork. That is the next TODO item.
- Question for the owner: should login be limited per IP, and where should that counter live (a Postgres table vs. Vercel KV/Upstash)? The per-IP TODO item needs this decision.

## 2026-12-08 — Bind uploads to the right place (TODO item 2)

**Done:**
- New `src/lib/blob-paths.ts` holds the shared rules: artwork ids must look like a cuid (`[a-z0-9]`, no slashes/dots); the upload route only signs `artworks/<artworkId>/<kind>.<jpg|png|webp>` (exactly what `photo-slot.tsx` already sends); stored URLs must be a single file directly inside `/artworks/<artworkId>/`; and `ownBlobHost()` derives this project's store host (`<storeId>.public.blob.vercel-storage.com`) from `BLOB_STORE_ID` or `BLOB_READ_WRITE_TOKEN`, the same way `@vercel/blob` resolves credentials.
- `/api/blob-upload`: rejects a pathname outside that pattern, parses `clientPayload` defensively, and sets `allowOverwrite: false` explicitly.
- `attachImage`: accepts only the exact host of our own store (no other `*.blob.vercel-storage.com` store, no port/userinfo), uses the stricter path check, and fails closed (generic error + server log) when no Blob credentials are configured.

**Verified** (placeholder `DATABASE_URL`/`DIRECT_URL` in the shell only): `npm ci` OK, `npx tsc --noEmit` exit 0, `npm run lint` exit 0, `npm run build` exit 0 (13 routes). The helpers were also exercised with a throwaway Node script (allowed/refused pathnames, host derivation from token and store id); no committed tests yet, as the repo has no test runner (TODO item "Add a test runner"); `blob-paths.ts` is pure and ready for Vitest cases.

**Open for the owner:**
- If the deployment authenticates Blob with Vercel OIDC (`BLOB_STORE_ID`) instead of `BLOB_READ_WRITE_TOKEN`, make sure `BLOB_STORE_ID` is set, or photo attaching will be refused. Should `.env.example` (later TODO item) list `BLOB_STORE_ID` too?
- Still open from yesterday: per-IP login limit storage (Postgres table vs. KV/Upstash).
