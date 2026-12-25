"use server";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, count, eq, inArray } from "drizzle-orm";
import { head } from "@vercel/blob";
import { db, dnas, artworks, drawings } from "@/db";
import { requireArtist } from "@/lib/auth/session";
import { buildDna, refineDna, getOwnedDna } from "@/lib/dna/build";
import { makeAddress } from "@/lib/dna/identity";
import { MAX_ARTWORKS, MIN_ARTWORKS } from "@/lib/dna/types";
import { getDemoArtist } from "@/lib/demo";
import { deleteBlobs } from "@/lib/storage";
import { randomHex, slugify } from "@/lib/util";

export type FormState = { error?: string };

const busy = (s: string) => s === "building" || s === "refining";

export async function createDna(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireArtist("/learn");
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
  const source = String(form.get("source") ?? "upload");
  if (name.length < 2) return { error: "Give the DNA a name." };
  const slug = slugify(name);
  if (!slug) return { error: "Use letters or numbers in the name." };
  const [taken] = await db.select({ id: dnas.id }).from(dnas).where(eq(dnas.slug, slug));
  if (taken) return { error: `The name "${name}" is taken. DNA names are unique so drawings can be traced to them.` };
  const demo = source === "upload" ? null : getDemoArtist(source);
  if (source !== "upload" && !demo) return { error: "Unknown demo artist." };

  const [dna] = await db.insert(dnas).values({
    ownerId: user.id, name, slug,
    address: makeAddress(`${user.id}:${slug}:${randomHex(16)}`),
    artistName: demo ? demo.name : user.displayName,
    demoArtist: demo?.slug ?? null,
    status: demo ? "building" : "draft",
    statusDetail: demo ? "Queued" : null,
  }).returning();

  if (demo) {
    await db.insert(artworks).values(demo.works.map((w) => ({
      dnaId: dna.id, ownerId: user.id, source: "demo" as const, path: w.file, title: `${w.title} (${w.year})`,
      contentType: "image/jpeg", width: w.width, height: w.height,
    })));
    after(() => buildDna(dna.id));
  }
  redirect(`/learn/${dna.id}`);
}

export async function registerArtwork(dnaId: string, pathname: string, contentType: string, bytes: number, title: string) {
  const user = await requireArtist("/learn");
  const dna = await getOwnedDna(dnaId, user.id);
  if (!dna || busy(dna.status) || dna.demoArtist) throw new Error("Not allowed");
  if (!pathname.startsWith(`artworks/${user.id}/${dnaId}/`)) throw new Error("Bad path");
  const [{ n }] = await db.select({ n: count() }).from(artworks).where(eq(artworks.dnaId, dnaId));
  if (n >= MAX_ARTWORKS) { await deleteBlobs([pathname]); throw new Error(`At most ${MAX_ARTWORKS} artworks per DNA`); }
  await head(pathname); // throws if the blob does not exist
  await db.insert(artworks).values({ dnaId, ownerId: user.id, source: "upload", path: pathname, contentType, bytes, title: title.slice(0, 120) || null });
  revalidatePath(`/learn/${dnaId}`);
}

export async function removeArtwork(form: FormData) {
  const user = await requireArtist("/learn");
  const id = String(form.get("id"));
  const [a] = await db.select().from(artworks).where(and(eq(artworks.id, id), eq(artworks.ownerId, user.id)));
  if (!a) return;
  const dna = await getOwnedDna(a.dnaId, user.id);
  if (!dna || busy(dna.status)) return;
  if (a.source === "upload") await deleteBlobs([a.path]);
  await db.delete(artworks).where(eq(artworks.id, id));
  revalidatePath(`/learn/${a.dnaId}`);
}

export async function startBuild(form: FormData) {
  const user = await requireArtist("/learn");
  const id = String(form.get("id"));
  const dna = await getOwnedDna(id, user.id);
  if (!dna || busy(dna.status)) return;
  const [{ n }] = await db.select({ n: count() }).from(artworks).where(eq(artworks.dnaId, id));
  if (n < MIN_ARTWORKS) return;
  const notes = String(form.get("notes") ?? "").trim().slice(0, 1000) || null;
  await db.update(dnas).set({ status: "building", progress: 1, statusDetail: "Queued" }).where(eq(dnas.id, id));
  after(() => buildDna(id, notes));
  revalidatePath(`/learn/${id}`);
}

export async function refine(form: FormData) {
  const user = await requireArtist("/learn");
  const id = String(form.get("id"));
  const instruction = String(form.get("instruction") ?? "").trim().slice(0, 500);
  const dna = await getOwnedDna(id, user.id);
  if (!dna || !dna.currentVersionId || busy(dna.status) || instruction.length < 3) return;
  await db.update(dnas).set({ status: "refining", statusDetail: `Applying: ${instruction}` }).where(eq(dnas.id, id));
  after(() => refineDna(id, instruction));
  revalidatePath(`/learn/${id}`);
}

export async function setVisibility(form: FormData) {
  const user = await requireArtist("/learn");
  const id = String(form.get("id"));
  const visibility = form.get("visibility") === "public" ? "public" : "private";
  const dna = await getOwnedDna(id, user.id);
  if (!dna || (visibility === "public" && !dna.currentVersionId)) return;
  await db.update(dnas).set({ visibility, updatedAt: new Date() }).where(eq(dnas.id, id));
  revalidatePath(`/learn/${id}`);
}

/** Forget what was learned. Uploaded works are deleted; demo works stay ready to re-learn. Past versions remain for provenance. */
export async function startOver(form: FormData) {
  const user = await requireArtist("/learn");
  const id = String(form.get("id"));
  const dna = await getOwnedDna(id, user.id);
  if (!dna || busy(dna.status)) return;
  const works = await db.select().from(artworks).where(eq(artworks.dnaId, id));
  const uploads = works.filter((w) => w.source === "upload");
  await deleteBlobs(uploads.map((w) => w.path));
  if (uploads.length) await db.delete(artworks).where(inArray(artworks.id, uploads.map((w) => w.id)));
  await db.update(artworks).set({ features: null, analysis: null }).where(eq(artworks.dnaId, id));
  await db.update(dnas).set({ status: "draft", progress: 0, statusDetail: null, currentVersionId: null, visibility: "private", updatedAt: new Date() }).where(eq(dnas.id, id));
  revalidatePath(`/learn/${id}`);
}

export async function deleteDna(form: FormData) {
  const user = await requireArtist("/learn");
  const id = String(form.get("id"));
  const dna = await getOwnedDna(id, user.id);
  if (!dna || busy(dna.status)) return;
  const works = await db.select().from(artworks).where(eq(artworks.dnaId, id));
  const draws = await db.select({ p: drawings.pathname }).from(drawings).where(eq(drawings.dnaId, id));
  await deleteBlobs([...works.filter((w) => w.source === "upload").map((w) => w.path), ...draws.flatMap((d) => (d.p ? [d.p] : []))]);
  await db.delete(dnas).where(eq(dnas.id, id));
  redirect("/learn");
}
