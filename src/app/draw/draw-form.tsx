"use client";
import { useActionState, useState } from "react";
import { createDrawing, type DrawState } from "./actions";
import { Submit } from "@/components/submit";
import { ASPECTS } from "@/lib/draw/types";

type Option = { slug: string; name: string; artistName: string; address: string; sigil: string; mine: boolean; visibility: string };

export function DrawForm({ options, initial }: { options: Option[]; initial?: string }) {
  const [state, action] = useActionState<DrawState, FormData>(createDrawing, {});
  const [dna, setDna] = useState(initial ?? "");
  const match = options.find((o) => o.name.toLowerCase() === dna.trim().toLowerCase() || o.slug === dna.trim());
  return (
    <form action={action} className="card space-y-5 p-6">
      <div className="grid gap-5 md:grid-cols-[1fr_160px]">
        <div>
          <label className="label" htmlFor="dna">DNA name</label>
          <div className="relative">
            {match && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" dangerouslySetInnerHTML={{ __html: match.sigil }} />}
            <input id="dna" name="dna" list="dna-options" value={dna} onChange={(e) => setDna(e.target.value)} required className={`field ${match ? "pl-12" : ""}`} placeholder="Type a public DNA name" autoComplete="off" />
          </div>
          <datalist id="dna-options">{options.map((o) => <option key={o.slug} value={o.name}>{o.artistName}{o.mine && o.visibility === "private" ? " (private, yours)" : ""}</option>)}</datalist>
          {match && <p className="mt-2 text-xs text-muted">Style DNA of {match.artistName} · <span className="font-mono">{match.address.slice(0, 14)}...</span></p>}
        </div>
        <div>
          <label className="label" htmlFor="aspect">Format</label>
          <select id="aspect" name="aspect" defaultValue="1:1" className="field appearance-none">{ASPECTS.map((a) => <option key={a}>{a}</option>)}</select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="prompt">What should it draw?</label>
        <textarea id="prompt" name="prompt" required minLength={3} maxLength={600} rows={3} className="field" placeholder="A lighthouse in a storm at dusk" />
      </div>
      <div className="flex items-center gap-4">
        <Submit pending="Asking the DNA...">Draw</Submit>
        <p className="text-xs text-faint">If the artist would never make it, the DNA refuses.</p>
      </div>
      {state.error && <p className="text-sm text-bad">{state.error}</p>}
    </form>
  );
}
