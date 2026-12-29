import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { IMAGE_KINDS } from "@/lib/labels";
import { MAX_PHOTO_BYTES, PHOTO_CONTENT_TYPES } from "@/lib/photo";
import { isAllowedUploadPathname, isSafeArtworkId } from "@/lib/blob-paths";

// Issues short-lived upload tokens so photos go straight from the phone to
// Vercel Blob (server actions are capped at 1 MB, photos are bigger).
// The database record is created afterwards by the attachImage action,
// which re-downloads and hashes the file.

export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const user = await getCurrentUser();
        if (!user) throw new Error("Not signed in");

        let payload: unknown;
        try {
          payload = JSON.parse(clientPayload ?? "{}");
        } catch {
          throw new Error("Bad upload request");
        }
        const { artworkId, kind } = (payload ?? {}) as { artworkId?: unknown; kind?: unknown };
        if (
          !isSafeArtworkId(artworkId) ||
          typeof kind !== "string" ||
          !(IMAGE_KINDS as readonly string[]).includes(kind)
        ) {
          throw new Error("Bad upload request");
        }
        // The client picks the pathname: only sign for this artwork's folder and kind.
        if (!isAllowedUploadPathname(pathname, artworkId, kind)) {
          throw new Error("Bad upload request");
        }

        const artwork = await prisma.artwork.findUnique({
          where: { id: artworkId },
          include: { artist: true },
        });
        if (
          !artwork ||
          artwork.status !== "DRAFT" ||
          artwork.artist.userId !== user.id ||
          artwork.artist.status !== "VERIFIED"
        ) {
          throw new Error("Not allowed");
        }

        return {
          allowedContentTypes: [...PHOTO_CONTENT_TYPES],
          maximumSizeInBytes: MAX_PHOTO_BYTES,
          addRandomSuffix: true,
          allowOverwrite: false,
          tokenPayload: JSON.stringify({ artworkId, kind, userId: user.id }),
        };
      },
    });
    return NextResponse.json(json);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
