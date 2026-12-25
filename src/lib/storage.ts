import "server-only";
import { get, put, del } from "@vercel/blob";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Artwork } from "@/db/schema";

async function streamToBuffer(stream: ReadableStream<Uint8Array>) {
  const chunks: Uint8Array[] = [];
  const reader = stream.getReader();
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); }
  return Buffer.concat(chunks);
}

export async function readPrivateBlob(pathname: string) {
  const res = await get(pathname, { access: "private" });
  if (!res || !res.stream) throw new Error("Blob not found: " + pathname);
  return streamToBuffer(res.stream as ReadableStream<Uint8Array>);
}

export async function readDemoFile(publicPath: string) {
  const clean = path.posix.normalize(publicPath);
  if (!clean.startsWith("/demo/")) throw new Error("Invalid demo path");
  return readFile(path.join(process.cwd(), "public", clean));
}

export async function loadArtworkBytes(a: Pick<Artwork, "source" | "path">) {
  if (!a.path) throw new Error("The original of this work was deleted after learning");
  return a.source === "demo" ? readDemoFile(a.path) : readPrivateBlob(a.path);
}

export async function putPrivate(pathname: string, body: Buffer, contentType: string) {
  return put(pathname, body, { access: "private", contentType, addRandomSuffix: false, allowOverwrite: true });
}

export async function deleteBlobs(pathnames: string[]) {
  const real = pathnames.filter(Boolean);
  if (real.length) await del(real);
}
