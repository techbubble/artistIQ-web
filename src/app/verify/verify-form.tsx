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
        <input type="file" name="image" accept="image/*" required className="w-full min-w-0 flex-1 text-[15px] text-muted file:mr-4 file:h-11 file:rounded-full file:border file:border-line file:bg-surface-2 file:px-5 file:text-[15px] file:font-medium file:text-fg" />
        <Submit className="btn-primary btn-lg" pending="Checking...">Verify image</Submit>
      </form>
      {state.error && <p className="text-[15px] text-bad">{state.error}</p>}
      {r && (r.found ? (
        <div className="card space-y-3 border-ok/40 p-6">
          <p className="text-lg font-medium text-ok">Credited work found{r.method === "watermark" ? " · invisible watermark" : ` · visual match (distance ${r.distance})`}</p>
          <p className="font-serif text-3xl">Made with &ldquo;{r.dna.name}&rdquo;, the style DNA of {r.dna.artistName}</p>
          <p className="break-all font-mono text-sm text-muted">{r.dna.address} · code {r.code}</p>
          <p className="text-[15px] text-muted">Prompt: {r.prompt}</p>
          <Link href={`/draw/${r.drawingId}`} className="btn-ghost">View the original</Link>
        </div>
      ) : (
        <p className="card p-6 text-lg text-muted">No artistIQ DNA found in this image.</p>
      ))}
    </div>
  );
}
