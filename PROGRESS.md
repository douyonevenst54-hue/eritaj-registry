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
