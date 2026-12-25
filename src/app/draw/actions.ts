"use server";
import { after } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, or } from "drizzle-orm";
import { db, dnas, drawings } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { runDrawing } from "@/lib/draw/run";
import { ASPECTS } from "@/lib/draw/types";
import { randomHex, slugify } from "@/lib/util";

export type DrawState = { error?: string };

export async function createDrawing(_: DrawState, form: FormData): Promise<DrawState> {
  const user = await requireUser("/draw");
  const dnaName = String(form.get("dna") ?? "").trim();
  const prompt = String(form.get("prompt") ?? "").trim().slice(0, 600);
  const aspect = String(form.get("aspect") ?? "1:1");
  if (!dnaName) return { error: "Choose a DNA by name." };
  if (prompt.length < 3) return { error: "Describe what to draw." };
  if (!(ASPECTS as readonly string[]).includes(aspect)) return { error: "Unsupported aspect ratio." };
  const slug = slugify(dnaName);
  const [dna] = await db.select().from(dnas).where(and(
    or(eq(dnas.slug, slug), eq(dnas.address, dnaName)),
    or(eq(dnas.visibility, "public"), eq(dnas.ownerId, user.id)),
  ));
  if (!dna) return { error: "That DNA is not available. Pick one of yours or a public one." };
  if (!dna.currentVersionId || dna.status === "building") return { error: `"${dna.name}" is still learning. Try again shortly.` };

  const [d] = await db.insert(drawings).values({
    userId: user.id, dnaId: dna.id, dnaVersionId: dna.currentVersionId, prompt, aspectRatio: aspect, code: randomHex(6),
  }).returning();
  const h = await headers();
  const site = h.get("x-forwarded-host") ?? h.get("host") ?? "artistiq";
  after(() => runDrawing(d.id, site));
  redirect(`/draw/${d.id}`);
}
