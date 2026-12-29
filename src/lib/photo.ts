// Rules for artwork photos, shared by the browser upload form, the upload-token
// route and the attachImage action. Keep this file free of server-only imports.

export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

export const PHOTO_CONTENT_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type PhotoContentType = (typeof PHOTO_CONTENT_TYPES)[number];

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const RIFF = [0x52, 0x49, 0x46, 0x46];
const WEBP = [0x57, 0x45, 0x42, 0x50];

function hasBytesAt(bytes: Uint8Array, offset: number, expected: readonly number[]): boolean {
  return expected.every((b, i) => bytes[offset + i] === b);
}

/**
 * Photo type read from the file's first bytes, ignoring its name and declared
 * content type (the uploader controls both). Null when it is not a JPEG, PNG or WebP.
 */
export function sniffPhotoType(bytes: Uint8Array): PhotoContentType | null {
  if (hasBytesAt(bytes, 0, JPEG_SIGNATURE)) return "image/jpeg";
  if (hasBytesAt(bytes, 0, PNG_SIGNATURE)) return "image/png";
  // "RIFF", a 4-byte size, then "WEBP".
  if (hasBytesAt(bytes, 0, RIFF) && hasBytesAt(bytes, 8, WEBP)) return "image/webp";
  return null;
}

/**
 * Reads a response body, stopping the download as soon as it passes `maxBytes`.
 * Returns null when the body is too big.
 */
export async function readBodyCapped(res: Response, maxBytes: number): Promise<Uint8Array | null> {
  if (!res.body) return new Uint8Array(0);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {}); // the size verdict stands even if closing fails
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}
