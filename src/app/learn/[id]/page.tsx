import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { db, artworks, dnaVersions } from "@/db";
import { requireArtist } from "@/lib/auth/session";
import { getOwnedDna } from "@/lib/dna/build";
import { MAX_ARTWORKS, MIN_ARTWORKS } from "@/lib/dna/types";
import { getDemoArtist } from "@/lib/demo";
import { Sigil } from "@/components/sigil";
import { Copy } from "@/components/copy";
import { AutoRefresh } from "@/components/auto-refresh";
import { StrandView } from "@/components/strand-view";
import { Submit } from "@/components/submit";
import { Uploader } from "./uploader";
import { startBuild, refine, setVisibility, startOver, deleteDna, removeArtwork } from "../actions";

export const maxDuration = 300;

const EXAMPLES = ["Avoid straight lines", "Never depict people", "Lean warmer, more ochre", "More negative space"];

export default async function DnaWorkbench({ params }: PageProps<"/learn/[id]">) {
  const { id } = await params;
  const user = await requireArtist(`/learn/${id}`);
  const dna = await getOwnedDna(id, user.id);
  if (!dna) notFound();
  const [works, versions] = await Promise.all([
    db.select().from(artworks).where(eq(artworks.dnaId, id)).orderBy(asc(artworks.createdAt)),
    db.select({ id: dnaVersions.id, version: dnaVersions.version, kind: dnaVersions.kind, instruction: dnaVersions.instruction, fingerprint: dnaVersions.fingerprint, createdAt: dnaVersions.createdAt, strand: dnaVersions.strand })
      .from(dnaVersions).where(eq(dnaVersions.dnaId, id)).orderBy(desc(dnaVersions.version)),
  ]);
  const current = versions.find((v) => v.id === dna.currentVersionId);
  const busy = dna.status === "building" || dna.status === "refining";
  const demo = dna.demoArtist ? getDemoArtist(dna.demoArtist) : null;
  const canBuild = works.length >= MIN_ARTWORKS && !busy;

  return (
    <div className="space-y-12">
      <AutoRefresh active={busy} />
      <section className="flex flex-wrap items-center gap-6">
        <Sigil address={dna.address} size={96} />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="eyebrow">{demo ? `Demo · ${demo.movement}` : "Style DNA"}</p>
          <h1 className="font-serif text-5xl">{dna.name}</h1>
          <p className="text-sm text-muted">Credited to <span className="text-paper">{dna.artistName}</span></p>
          <Copy text={dna.address} />
        </div>
        <div className="flex flex-col items-end gap-3">
          <form action={setVisibility} className="flex items-center gap-1 rounded-full border border-line p-1 text-sm">
            <input type="hidden" name="id" value={dna.id} />
            {(["private", "public"] as const).map((v) => (
              <button key={v} name="visibility" value={v} disabled={v === "public" && !current}
                className={`rounded-full px-4 py-1.5 capitalize disabled:opacity-40 ${dna.visibility === v ? "bg-paper text-ink" : "text-muted hover:text-paper"}`}>{v}</button>
            ))}
          </form>
          {current && (
            <div className="flex gap-4 text-sm">
              <Link href={`/draw?dna=${dna.slug}`} className="text-accent hover:underline">Draw with it</Link>
              {dna.visibility === "public" && <Link href={`/dna/${dna.slug}`} className="text-muted hover:text-paper">Public page</Link>}
              <a href={`/api/dna/${dna.id}/strand`} className="text-muted hover:text-paper">Strand JSON</a>
            </div>
          )}
        </div>
      </section>

      {busy && (
        <section className="card space-y-3 p-6">
          <div className="flex justify-between text-sm"><span>{dna.statusDetail ?? "Working"}</span><span className="font-mono text-muted">{dna.status === "building" ? `${dna.progress}%` : ""}</span></div>
          <div className="h-1 overflow-hidden rounded-full bg-ink-3">
            <div className={`h-full bg-accent transition-all duration-700 ${dna.status === "refining" ? "w-1/3 animate-pulse" : ""}`} style={dna.status === "building" ? { width: `${dna.progress}%` } : undefined} />
          </div>
        </section>
      )}
      {dna.status === "failed" && <p className="card border-bad/40 p-5 text-sm text-bad">Learning failed: {dna.statusDetail}. You can try again.</p>}
      {dna.status === "ready" && dna.statusDetail && <p className="card border-warn/40 p-5 text-sm text-warn">{dna.statusDetail}</p>}

      {current && (
        <section className="grid gap-10 lg:grid-cols-[1fr_320px]">
          <div className="card p-7"><StrandView strand={current.strand} /></div>
          <aside className="space-y-6">
            <form action={refine} className="card space-y-4 p-5">
              <input type="hidden" name="id" value={dna.id} />
              <h3 className="font-serif text-2xl">Finesse</h3>
              <p className="text-xs text-muted">Tell it what it got wrong. Each instruction becomes a permanent directive and a new version.</p>
              <textarea name="instruction" required minLength={3} maxLength={500} rows={3} className="field text-sm" placeholder={EXAMPLES[0]} disabled={busy} />
              <p className="text-xs text-faint">e.g. {EXAMPLES.join(" · ")}</p>
              <Submit pending="Applying..." disabled={busy}>Apply</Submit>
            </form>
            <div className="card space-y-3 p-5">
              <h3 className="eyebrow">Versions</h3>
              <ol className="space-y-2.5 text-sm">
                {versions.map((v) => (
                  <li key={v.id} className={v.id === current.id ? "" : "opacity-60"}>
                    <div className="flex justify-between"><span>v{v.version} · {v.kind}</span><span className="font-mono text-xs text-faint">{v.fingerprint.slice(0, 10)}</span></div>
                    {v.instruction && <p className="truncate text-xs text-muted">{v.instruction}</p>}
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </section>
      )}

      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-3xl">Corpus</h2>
            <p className="text-sm text-muted">
              {works.length} {works.length === 1 ? "work" : "works"}{works.length < MIN_ARTWORKS ? ` · add ${MIN_ARTWORKS - works.length} more to learn` : ""}.
              {demo ? " Public-domain works from Wikimedia Commons." : " Private to you; never shown to anyone else."}
            </p>
          </div>
          <form action={startBuild} className="flex items-end gap-3">
            <input type="hidden" name="id" value={dna.id} />
            {!demo && <input name="notes" maxLength={1000} className="field w-64 py-2 text-sm" placeholder="Optional notes about your practice" disabled={!canBuild} />}
            <Submit pending="Starting..." disabled={!canBuild}>{current ? "Re-learn" : "Learn"} from {works.length}</Submit>
          </form>
        </div>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {works.map((w) => (
            <figure key={w.id} className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-ink-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={w.source === "demo" ? w.path : `/api/media/artwork/${w.id}?w=400`} alt={w.title ?? ""} className="h-full w-full object-cover" loading="lazy" />
              {w.analysis && <span className="absolute left-2 top-2 h-2 w-2 rounded-full bg-ok" title="Studied" />}
              <figcaption className="absolute inset-x-0 bottom-0 truncate bg-ink/80 px-2 py-1 text-[11px] text-muted opacity-0 transition group-hover:opacity-100">{w.title}</figcaption>
              {!busy && !demo && (
                <form action={removeArtwork} className="absolute right-1.5 top-1.5 opacity-0 transition group-hover:opacity-100">
                  <input type="hidden" name="id" value={w.id} />
                  <button className="rounded-full bg-ink/80 px-2 text-xs text-muted hover:text-bad" title="Remove">x</button>
                </form>
              )}
            </figure>
          ))}
          {!demo && !busy && works.length < MAX_ARTWORKS && <Uploader dnaId={dna.id} userId={user.id} remaining={MAX_ARTWORKS - works.length} />}
        </div>
        {demo && (
          <details className="text-xs text-faint">
            <summary className="cursor-pointer">Sources and licenses</summary>
            <ul className="mt-2 space-y-1">{demo.works.map((w) => <li key={w.file}><a href={w.source} className="hover:text-paper" target="_blank" rel="noreferrer">{w.title} ({w.year})</a> · {w.license} · {w.credit}</li>)}</ul>
          </details>
        )}
      </section>

      <section className="flex flex-wrap gap-3 border-t border-line pt-8">
        <form action={startOver}><input type="hidden" name="id" value={dna.id} /><Submit className="btn-ghost" pending="Resetting..." disabled={busy}>Start over</Submit></form>
        <form action={deleteDna}><input type="hidden" name="id" value={dna.id} /><Submit className="btn-danger" pending="Deleting..." disabled={busy}>Delete DNA</Submit></form>
        <p className="self-center text-xs text-faint">Start over forgets what was learned{demo ? "" : " and deletes your uploads"}. Past versions are kept so existing drawings stay traceable.</p>
      </section>
    </div>
  );
}
