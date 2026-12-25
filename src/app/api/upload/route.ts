import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth/session";
import { getOwnedDna } from "@/lib/dna/build";

export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const json = await handleUpload({
      body, request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const user = await getUser();
        if (!user) throw new Error("Not signed in");
        const dnaId = clientPayload ?? "";
        const dna = await getOwnedDna(dnaId, user.id);
        if (!dna || dna.demoArtist || dna.status === "building" || dna.status === "refining") throw new Error("Not allowed");
        if (!pathname.startsWith(`artworks/${user.id}/${dnaId}/`)) throw new Error("Bad path");
        return {
          allowedContentTypes: ["image/jpeg", "image/png", "image/webp"],
          maximumSizeInBytes: 25 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {},
    });
    return NextResponse.json(json);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Upload failed" }, { status: 400 });
  }
}
