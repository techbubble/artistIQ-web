"use client";
import { upload } from "@vercel/blob/client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { registerArtwork } from "../actions";

export function Uploader({ dnaId, userId, remaining }: { dnaId: string; userId: string; remaining: number }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  async function handle(files: FileList | File[]) {
    const list = Array.from(files).filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type)).slice(0, remaining);
    if (!list.length) { setError("Use JPEG, PNG or WebP images."); return; }
    setError(null);
    let i = 0;
    for (const f of list) {
      i++;
      setBusy(`Uploading ${i} of ${list.length}`);
      try {
        const safe = f.name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);
        const blob = await upload(`artworks/${userId}/${dnaId}/${safe}`, f, {
          access: "private", handleUploadUrl: "/api/upload", clientPayload: dnaId, multipart: f.size > 8 * 1024 * 1024,
        });
        await registerArtwork(dnaId, blob.pathname, f.type, f.size, f.name.replace(/\.[^.]+$/, ""));
      } catch (e) {
        setError(`${f.name}: ${e instanceof Error ? e.message : "upload failed"}`);
      }
    }
    setBusy(null);
    router.refresh();
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files); }}
      onClick={() => !busy && input.current?.click()}
      className={`flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-center text-sm transition ${drag ? "border-accent bg-accent/5" : "border-line hover:border-muted"}`}
    >
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => e.target.files && handle(e.target.files)} />
      <span className="text-2xl text-muted">+</span>
      <span className="text-muted">{busy ?? "Add artworks"}</span>
      {error && <span className="text-xs text-bad">{error}</span>}
    </div>
  );
}
