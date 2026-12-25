"use client";
import Link from "next/link";
import { useActionState } from "react";
import { verifyAction, type VerifyState } from "./actions";
import { Submit } from "@/components/submit";

export function VerifyForm() {
  const [state, action] = useActionState<VerifyState, FormData>(verifyAction, {});
  const r = state.result;
  return (
    <div className="space-y-6">
      <form action={action} className="card flex flex-wrap items-center gap-4 p-6">
        <input type="file" name="image" accept="image/*" required className="flex-1 text-sm text-muted file:mr-4 file:rounded-full file:border-0 file:bg-ink-3 file:px-4 file:py-2 file:text-paper" />
        <Submit pending="Reading...">Verify</Submit>
      </form>
      {state.error && <p className="text-sm text-bad">{state.error}</p>}
      {r && (r.found ? (
        <div className="card space-y-3 border-ok/40 p-6">
          <p className="eyebrow text-ok">Credited work found{r.method === "watermark" ? " · invisible watermark" : ` · visual match (distance ${r.distance})`}</p>
          <p className="font-serif text-3xl">Made with &ldquo;{r.dna.name}&rdquo;, the style DNA of {r.dna.artistName}</p>
          <p className="break-all font-mono text-xs text-muted">{r.dna.address} · code {r.code}</p>
          <p className="text-sm text-muted">Prompt: {r.prompt}</p>
          <Link href={`/draw/${r.drawingId}`} className="btn-ghost">View the original</Link>
        </div>
      ) : (
        <p className="card p-6 text-sm text-muted">No artistIQ provenance found in this image.</p>
      ))}
    </div>
  );
}
