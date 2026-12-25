"use client";
import { uploadPresigned } from "@vercel/blob/client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { registerArtwork } from "../actions";

export function Uploader({ dnaId, userId, remaining, large = false }: { dnaId: string; userId: string; remaining: number; large?: boolean }) {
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
        const unique = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        const blob = await uploadPresigned(`artworks/${userId}/${dnaId}/${unique}-${safe}`, f, {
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
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition ${large ? "h-64 w-full text-lg" : "aspect-square text-[15px]"} ${drag ? "border-accent bg-accent/5" : "border-line bg-surface hover:border-fg/40"}`}
    >
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => e.target.files && handle(e.target.files)} />
      <span className="text-3xl text-muted">+</span>
      <span className="font-medium">{busy ?? (large ? "Drop your artworks here, or click to choose" : "Add more")}</span>
      {large && !busy && <span className="text-[15px] text-muted">JPEG, PNG or WebP · up to {remaining} files · originals deleted after learning</span>}
      {error && <span className="text-sm text-bad">{error}</span>}
    </div>
  );
}
