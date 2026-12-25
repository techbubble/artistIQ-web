"use server";
import { verifyImage, type VerifyResult } from "@/lib/draw/verify";

export type VerifyState = { result?: VerifyResult; error?: string };

export async function verifyAction(_: VerifyState, form: FormData): Promise<VerifyState> {
  const f = form.get("image");
  if (!(f instanceof File) || f.size === 0) return { error: "Choose an image." };
  if (f.size > 4 * 1024 * 1024) return { error: "Images up to 4 MB." };
  try {
    return { result: await verifyImage(Buffer.from(await f.arrayBuffer())) };
  } catch (e) {
    console.error(e);
    return { error: "Could not read that image." };
  }
}
