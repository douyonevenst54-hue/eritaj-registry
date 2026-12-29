import { IMAGE_KINDS } from "@/lib/labels";

// Where artwork photos may live in Vercel Blob, and which Blob store is ours.
// Shared by the upload-token route and the attachImage action so both apply
// the same rules.

// Prisma cuid() ids; anything else (slashes, dots, "..") is refused outright.
const ID_RE = /^[a-z0-9]{1,64}$/i;

const EXTENSIONS = ["jpg", "png", "webp"] as const;

export function isSafeArtworkId(artworkId: unknown): artworkId is string {
  return typeof artworkId === "string" && ID_RE.test(artworkId);
}

/**
 * The only pathname the upload route will sign for: exactly
 * `artworks/<artworkId>/<kind>.<ext>` (Blob adds a random suffix afterwards).
 */
export function isAllowedUploadPathname(pathname: string, artworkId: string, kind: string): boolean {
  if (!isSafeArtworkId(artworkId) || !(IMAGE_KINDS as readonly string[]).includes(kind)) return false;
  const base = `artworks/${artworkId}/${kind.toLowerCase()}.`;
  if (!pathname.startsWith(base)) return false;
  return (EXTENSIONS as readonly string[]).includes(pathname.slice(base.length));
}

/**
 * True when a stored-blob pathname (as it appears in the URL, with leading
 * slash) is a single file directly inside this artwork's folder.
 */
export function isArtworkBlobPathname(pathname: string, artworkId: string): boolean {
  if (!isSafeArtworkId(artworkId)) return false;
  const prefix = `/artworks/${artworkId}/`;
  if (!pathname.startsWith(prefix)) return false;
  const file = pathname.slice(prefix.length);
  return file.length > 0 && !file.includes("/");
}

/**
 * Store id of this project's Blob store, from `BLOB_STORE_ID` or the
 * `BLOB_READ_WRITE_TOKEN` (`vercel_blob_rw_<storeId>_<secret>`), matching how
 * `@vercel/blob` resolves credentials. Null when not configured.
 */
export function blobStoreId(env: Record<string, string | undefined> = process.env): string | null {
  const explicit = env.BLOB_STORE_ID?.trim();
  if (explicit) {
    const id = explicit.startsWith("store_") ? explicit.slice("store_".length) : explicit;
    return id || null;
  }
  const token = env.BLOB_READ_WRITE_TOKEN?.trim();
  if (token) {
    const [, , , storeId = ""] = token.split("_");
    return storeId || null;
  }
  return null;
}

/** Hostname of this project's public Blob store, lowercased. Null when not configured. */
export function ownBlobHost(env: Record<string, string | undefined> = process.env): string | null {
  const id = blobStoreId(env);
  return id ? `${id}.public.blob.vercel-storage.com`.toLowerCase() : null;
}
