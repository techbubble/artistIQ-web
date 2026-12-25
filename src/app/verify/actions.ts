"use server";
import { verifyImage, type VerifyResult } from "@/lib/draw/verify";
import { db, verifications } from "@/db";

export type VerifyState = { result?: VerifyResult; error?: string };

export async function verifyAction(_: VerifyState, form: FormData): Promise<VerifyState> {
  const f = form.get("image");
  if (!(f instanceof File) || f.size === 0) return { error: "Choose an image." };
  if (f.size > 4 * 1024 * 1024) return { error: "Images up to 4 MB." };
  try {
    const result = await verifyImage(Buffer.from(await f.arrayBuffer()));
    await db.insert(verifications).values(result.found
      ? { drawingId: result.drawingId, found: true, method: result.method }
      : { found: false }).catch((e) => console.error("verification log failed", e));
    return { result };
  } catch (e) {
    console.error(e);
    return { error: "Could not read that image." };
  }
}
