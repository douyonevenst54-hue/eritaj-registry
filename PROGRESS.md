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

## 2026-12-28 — Safer photo download (TODO item 3)

This branch goes straight to `main` and carries the commits of the open PRs #1 and #2. Merging it lands all of them; or merge those first and it shrinks to this item.

**Done**
- `attachImage` stops downloading a photo once it passes 15 MB. Before, it read the whole file into memory first.
- The server checks the file's first bytes and refuses anything that is not JPEG, PNG or WebP. Before, an HTML page sent as a photo was saved.
- If the download breaks off, the artist sees the usual "try again" message and the unsaved file is removed. Before, the action crashed and left the file behind.
- The size limit and the allowed types now live in one place, `src/lib/photo.ts`, used by the upload form, the upload route and `attachImage`.

**Verification**
- `npm run lint`, `npx tsc --noEmit`, `npm run build` with placeholder database URLs: exit 0
- Ran the old and new `attachImage` side by side with a local file server and a fake database (a throwaway script, not committed), 14 cases. Valid photos, including one of exactly 15 MB, are saved with the same fingerprint as before. For an 80 MB file, the server sent 16 MB instead of 80.
- No automated test was added: the repo has no test runner yet. That is TODO item 5.
- Not tried in a browser or against the real Blob store.

**Left open / questions for the owner**
- Only the first bytes are checked, so a damaged photo that starts correctly is still accepted.
- Still waiting: where should the per-IP login limit be stored, a Postgres table or Vercel KV/Upstash?
- Still waiting: if production uses Vercel OIDC for Blob, `BLOB_STORE_ID` must be set or photos are refused.
