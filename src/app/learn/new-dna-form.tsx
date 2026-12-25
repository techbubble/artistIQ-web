"use client";
import { useActionState, useState } from "react";
import { createDna, type FormState } from "./actions";
import { Submit } from "@/components/submit";

type Demo = { slug: string; name: string; movement: string; lifespan: string; blurb: string; count: number; thumbs: string[] };

export function NewDnaForm({ demos }: { demos: Demo[] }) {
  const [state, action] = useActionState<FormState, FormData>(createDna, {});
  const [source, setSource] = useState("upload");
  const demo = demos.find((d) => d.slug === source);
  return (
    <form action={action} className="card grid gap-6 p-6 md:grid-cols-[1fr_1fr_auto] md:items-end">
      <div>
        <label className="label" htmlFor="name">DNA name</label>
        <input id="name" name="name" required maxLength={60} className="field" placeholder={demo ? `e.g. ${demo.name.split(" ").pop()} Waves` : "e.g. Night Harbor"} />
      </div>
      <div>
        <label className="label" htmlFor="source">Learn from</label>
        <select id="source" name="source" value={source} onChange={(e) => setSource(e.target.value)} className="field appearance-none">
          <option value="upload">My own artworks (upload)</option>
          <optgroup label="Try it with a public-domain demo set">
            {demos.map((d) => <option key={d.slug} value={d.slug}>{d.name} · {d.movement}</option>)}
          </optgroup>
        </select>
      </div>
      <Submit pending="Creating...">{demo ? "Learn this demo" : "Create"}</Submit>
      {demo && (
        <div className="flex flex-wrap items-center gap-4 md:col-span-3">
          <div className="flex -space-x-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {demo.thumbs.map((t) => <img key={t} src={t} alt="" className="h-14 w-14 rounded-lg border-2 border-ink-2 object-cover" />)}
          </div>
          <p className="max-w-xl text-sm text-muted">
            {demo.count} public-domain works by {demo.name} ({demo.lifespan}) from Wikimedia Commons. {demo.blurb} Drawings made with this DNA are credited to {demo.name}.
          </p>
        </div>
      )}
      {state.error && <p className="text-sm text-bad md:col-span-3">{state.error}</p>}
    </form>
  );
}
