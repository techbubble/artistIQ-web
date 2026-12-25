import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { db, artworks, dnaVersions } from "@/db";
import { getUser, requireArtist } from "@/lib/auth/session";
import { getOwnedDna } from "@/lib/dna/build";
import { MAX_ARTWORKS, MIN_ARTWORKS } from "@/lib/dna/types";
import { getDemoArtist } from "@/lib/demo";
import { isMinted } from "@/lib/dna/identity";
import { Sigil } from "@/components/sigil";
import { Copy } from "@/components/copy";
import { AutoRefresh } from "@/components/auto-refresh";
import { StrandView } from "@/components/strand-view";
import { Submit } from "@/components/submit";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { Pipeline } from "@/components/pipeline";
import { Findings } from "@/components/findings";
import { Uploader } from "./uploader";
import { startBuild, refine, setVisibility, startOver, deleteDna, removeArtwork } from "../actions";

export const maxDuration = 300;

const EXAMPLES = ["Avoid straight lines", "Never depict people", "Lean warmer, more ochre", "More negative space"];

function Section({ title, description, children, aside }: { title: string; description?: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="h-section">{title}</h2>
          {description && <p className="text-[15px] text-muted">{description}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export async function generateMetadata({ params }: PageProps<"/learn/[id]">) {
  const { id } = await params;
  const user = await getUser();
  const dna = user ? await getOwnedDna(id, user.id) : null;
  return { title: dna ? dna.name : "Learn" };
}

export default async function DnaWorkbench({ params }: PageProps<"/learn/[id]">) {
  const { id } = await params;
  const user = await requireArtist(`/learn/${id}`);
  const dna = await getOwnedDna(id, user.id);
  if (!dna) notFound();
  const [works, versions] = await Promise.all([
    db.select().from(artworks).where(eq(artworks.dnaId, id)).orderBy(asc(artworks.createdAt)),
    db.select().from(dnaVersions).where(eq(dnaVersions.dnaId, id)).orderBy(desc(dnaVersions.version)),
  ]);
  const current = versions.find((v) => v.id === dna.currentVersionId);
  const busy = dna.status === "building" || dna.status === "refining";
  const demo = dna.demoArtist ? getDemoArtist(dna.demoArtist) : null;
  const canBuild = works.length >= MIN_ARTWORKS && !busy;
  const canUpload = !demo && !busy && works.length < MAX_ARTWORKS;
  // After learning, only the reference copies still have an image.
  const shown = works.filter((w) => w.path);
  const pruned = shown.length < works.length;

  return (
    <div className="space-y-14">
      <AutoRefresh active={busy} />
      <Link href="/learn" className="text-[15px] text-muted hover:text-fg">&lsaquo; All DNAs</Link>

      <header className="flex flex-col gap-5 border-b border-line pb-8 sm:flex-row sm:items-center sm:gap-6">
        <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-6">
          <Sigil seed={current?.fingerprint} size={80} />
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="h-page">{dna.name}</h1>
            {dna.artistName !== dna.name && <p className="text-lg text-muted">by <span className="text-fg">{dna.artistName}</span></p>}
            {isMinted(dna.address) ? <Copy text={dna.address} /> : <p className="text-sm text-muted">Its identity and emblem are generated from what it learns.</p>}
          </div>
        </div>
        {current && !busy && <Link href={`/draw?dna=${dna.slug}`} className="btn-accent btn-lg w-full sm:w-auto">Draw with this DNA</Link>}
      </header>

      {busy && <Pipeline status={dna.status} progress={dna.progress} detail={dna.statusDetail} />}
      {dna.status === "failed" && <p className="rounded-2xl border border-bad/40 bg-bad/5 p-5 text-[15px] text-bad">Learning failed: {dna.statusDetail}. Check your works and try again.</p>}
      {dna.status === "ready" && dna.statusDetail && <p className="rounded-2xl border border-warn/40 bg-warn/5 p-5 text-[15px] text-warn">{dna.statusDetail}</p>}

      {!current && !busy && (
        <Section title={works.length < MIN_ARTWORKS ? "Step 1: Add your works" : "Step 2: Learn"}
          description={works.length < MIN_ARTWORKS ? `Add at least ${MIN_ARTWORKS} works that are unmistakably yours (${works.length} of ${MIN_ARTWORKS} so far). More is better, up to ${MAX_ARTWORKS}.` : `${works.length} works ready. Learning takes about a minute.`}>
          {works.length >= MIN_ARTWORKS && (
            <form action={startBuild} className="card flex flex-wrap items-end gap-4 p-6">
              <input type="hidden" name="id" value={dna.id} />
              <div className="min-w-64 flex-1">
                <label className="label" htmlFor="notes">Anything it should know? (optional)</label>
                <input id="notes" name="notes" maxLength={1000} className="field" placeholder="e.g. I work in gouache; the muted greens are deliberate" />
              </div>
              <Submit className="btn-accent btn-lg" pending="Starting...">Learn from {works.length} works</Submit>
            </form>
          )}
          {works.length === 0 && canUpload && <Uploader dnaId={dna.id} userId={user.id} remaining={MAX_ARTWORKS} large />}
        </Section>
      )}

      {current && (
        <>
          <Section title="Who can draw with it">
            <form action={setVisibility} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={dna.id} />
              {([
                ["private", "Private", "Only you can draw with it."],
                ["public", "Public", `Anyone can draw with it. Every drawing is credited to ${dna.artistName}.`],
              ] as const).map(([v, t, d]) => {
                const on = dna.visibility === v;
                return (
                  <button key={v} name="visibility" value={v} disabled={busy}
                    className={`flex items-start gap-4 rounded-2xl border-2 p-5 text-left transition ${on ? "border-fg bg-surface" : "border-line hover:border-fg/40"}`}>
                    <span className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-fg" : "border-line"}`}>{on && <span className="h-2.5 w-2.5 rounded-full bg-fg" />}</span>
                    <span><span className="block text-lg font-medium">{t}</span><span className="text-[15px] text-muted">{d}</span></span>
                  </button>
                );
              })}
            </form>
          </Section>

          <Section title="The DNA" description={`Version ${current.version} · fingerprint ${current.fingerprint.slice(0, 12)}`}
            aside={<a href={`/api/dna/${dna.id}/strand`} className="btn-ghost">Download JSON</a>}>
            <div className="card p-8"><StrandView strand={current.strand} /></div>
          </Section>

          <Section title="Finesse" description="Tell it what it got wrong, in plain words. Each instruction becomes a permanent rule and a new version.">
            <form action={refine} className="card space-y-4 p-6">
              <input type="hidden" name="id" value={dna.id} />
              <textarea name="instruction" required minLength={3} maxLength={500} rows={2} className="field !text-lg" placeholder={EXAMPLES[0]} disabled={busy} />
              <div className="flex flex-wrap items-center gap-4">
                <Submit className="btn-primary" pending="Applying..." disabled={busy}>Apply</Submit>
                <p className="text-[15px] text-muted">For example: {EXAMPLES.join(" · ")}</p>
              </div>
            </form>
            {versions.length > 1 && (
              <ol className="card divide-y divide-line">
                {versions.map((v) => (
                  <li key={v.id} className={`flex items-center gap-4 px-5 py-3 text-[15px] ${v.id === current.id ? "" : "text-muted"}`}>
                    <span className="w-10 font-medium">v{v.version}</span>
                    <span className="flex-1 truncate">{v.kind === "refine" ? v.instruction : "Learned from works"}</span>
                    {v.id === current.id && <span className="rounded-full bg-ok/15 px-2.5 py-0.5 text-sm text-ok">Current</span>}
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </>
      )}

      {works.length > 0 && (
        <Section title="Works" description={demo ? `${works.length} public-domain works by ${demo.name} from Wikimedia Commons.` : pruned ? `Learned from ${works.length} works. The originals were deleted after learning; ${shown.length} small reference copies are kept privately to guide drawings.` : `${works.length} of up to ${MAX_ARTWORKS}. Private to you. Originals are deleted as soon as learning finishes; only 4 small reference copies are kept.`}
          aside={current && !demo ? (
            <form action={startBuild}>
              <input type="hidden" name="id" value={dna.id} />
              <Submit className="btn-ghost" pending="Starting..." disabled={!canBuild}>Re-learn from {works.length} works</Submit>
            </form>
          ) : undefined}>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {shown.map((w) => (
              <figure key={w.id} className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-surface-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={w.source === "demo" ? w.path : `/api/media/artwork/${w.id}?w=400`} alt={w.title ?? ""} className="h-full w-full object-cover" />
                {!busy && !demo && (
                  <form action={removeArtwork} className="absolute right-2 top-2">
                    <input type="hidden" name="id" value={w.id} />
                    <button className="rounded-full bg-bg/90 px-3 py-1 text-sm font-medium text-fg shadow hover:text-bad" title="Remove this work">Remove</button>
                  </form>
                )}
              </figure>
            ))}
            {canUpload && <Uploader dnaId={dna.id} userId={user.id} remaining={MAX_ARTWORKS - works.length} />}
          </div>
        </Section>
      )}

      <Findings works={works} />

      {!demo && (
        <section className="space-y-4 rounded-2xl border border-bad/30 p-6">
          <h2 className="text-lg font-medium">Danger zone</h2>
          <div className="flex flex-wrap gap-3">
            <form action={startOver}><input type="hidden" name="id" value={dna.id} /><ConfirmSubmit className="btn-ghost" disabled={busy} message="Start over? What was learned is forgotten and any remaining copies of your works are deleted.">Start over</ConfirmSubmit></form>
            <form action={deleteDna}><input type="hidden" name="id" value={dna.id} /><ConfirmSubmit disabled={busy} message={`Delete "${dna.name}" permanently, including its drawings?`}>Delete DNA</ConfirmSubmit></form>
          </div>
          <p className="text-[15px] text-muted">Start over forgets what was learned and deletes your uploaded works. Delete removes the DNA and every drawing made with it.</p>
        </section>
      )}
    </div>
  );
}
