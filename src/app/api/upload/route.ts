import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { issueSignedToken } from "@vercel/blob";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth/session";
import { getOwnedDna } from "@/lib/dna/build";

const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 25 * 1024 * 1024;

/**
 * Presigned client uploads. Works with OIDC-connected Blob stores (no BLOB_READ_WRITE_TOKEN needed)
 * and with a read-write token locally.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadPresignedBody;
  // We register uploads from the client after they finish, so completion callbacks are not used.
  if (body.type !== "blob.generate-presigned-url") return NextResponse.json({ error: "Unsupported" }, { status: 400 });
  try {
    const json = await handleUploadPresigned({
      body, request,
      // Only used to verify completion callbacks, which this route never requests.
      webhookPublicKey: process.env.BLOB_WEBHOOK_PUBLIC_KEY ?? "callbacks-disabled",
      getSignedToken: async (pathname, clientPayload) => {
        const user = await getUser();
        if (!user) throw new Error("Not signed in");
        const dnaId = clientPayload ?? "";
        const dna = await getOwnedDna(dnaId, user.id);
        if (!dna || dna.demoArtist || dna.status === "building" || dna.status === "refining") throw new Error("Not allowed");
        if (!pathname.startsWith(`artworks/${user.id}/${dnaId}/`)) throw new Error("Bad path");
        const constraints = { allowedContentTypes: ALLOWED, maximumSizeInBytes: MAX_BYTES, validUntil: Date.now() + 15 * 60 * 1000 };
        const token = await issueSignedToken({ pathname, operations: ["put"], ...constraints });
        return { token, urlOptions: { ...constraints, addRandomSuffix: false, allowOverwrite: false } };
      },
    });
    return NextResponse.json(json);
  } catch (e) {
    console.error("upload token failed", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Upload failed" }, { status: 400 });
  }
}
