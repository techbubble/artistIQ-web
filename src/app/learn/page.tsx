import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, dnas, artworks, dnaVersions } from "@/db";
import { requireArtist } from "@/lib/auth/session";
import { getDemoArtist } from "@/lib/demo";
import { MAX_ARTWORKS, MIN_ARTWORKS } from "@/lib/dna/types";
import { getDemoDnas } from "@/lib/demo/seed";
import { Sigil } from "@/components/sigil";
import { PageHeader } from "@/components/page-header";
import { NewDnaForm } from "./new-dna-form";

export const metadata = { title: "Learn" };
export const maxDuration = 300;

const STATUS: Record<string, { label: string; tone: string }> = {
  draft: { label: "Needs artworks", tone: "bg-surface-2 text-muted" },
  building: { label: "Learning...", tone: "bg-warn/15 text-warn" },
  refining: { label: "Refining...", tone: "bg-warn/15 text-warn" },
  ready: { label: "Ready", tone: "bg-ok/15 text-ok" },
  failed: { label: "Failed", tone: "bg-bad/15 text-bad" },
};

export default async function LearnPage() {
  const user = await requireArtist("/learn");
  const rows = await db.select({
    dna: dnas,
    fingerprint: dnaVersions.fingerprint,
    works: sql<number>`(select count(*) from ${artworks} where ${artworks.dnaId} = ${dnas.id})`.mapWith(Number),
  }).from(dnas).leftJoin(dnaVersions, eq(dnaVersions.id, dnas.currentVersionId)).where(eq(dnas.ownerId, user.id)).orderBy(desc(dnas.updatedAt));
  const demos = (await getDemoDnas()).flatMap((dna) => { const artist = getDemoArtist(dna.demoArtist!); return artist ? [{ dna, artist }] : []; });

  return (
    <div className="space-y-16">
      <PageHeader title="Learn" description={`Teach it your style. Upload ${MIN_ARTWORKS} to ${MAX_ARTWORKS} of your works; it studies each one and writes a DNA you can finesse, keep private or make public, and draw with.`} />

      <section className={rows.length ? "grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.2fr]" : "max-w-xl"}>
        <NewDnaForm />
        {rows.length > 0 && <div className="space-y-4">
          <h2 className="h-section">Your DNAs</h2>
          <div className="space-y-3">
              {rows.map(({ dna, works, fingerprint }) => (
                <Link key={dna.id} href={`/learn/${dna.id}`} className="card flex items-center gap-4 p-4 transition hover:border-fg/30">
                  <Sigil seed={fingerprint} size={52} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-2xl leading-tight">{dna.name}</p>
                    <p className="truncate text-[15px] text-muted">{works} works · {dna.visibility === "public" ? "Public" : "Private"}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-sm font-medium ${STATUS[dna.status].tone}`}>{STATUS[dna.status].label}</span>
                  <span className="text-xl text-muted">&rsaquo;</span>
                </Link>
              ))}
          </div>
        </div>}
      </section>

      {demos.length > 0 && (
        <section className="space-y-6 border-t border-line pt-12">
          <div className="space-y-2">
            <h2 className="h-section">See how a DNA is learned</h2>
            <p className="text-lg text-muted">These demo DNAs were learned from public-domain works. Open one to see what was measured and understood in each work.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {demos.map(({ dna, artist }) => (
              <div key={dna.id} className="card flex flex-col overflow-hidden">
                <div className="flex h-36 gap-px overflow-hidden bg-line">
                  {artist.works.slice(0, 3).map((w) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={w.file} src={w.file} alt="" className="h-full min-w-0 flex-1 object-cover" />
                  ))}
                </div>
                <div className="flex items-center gap-3 p-5">
                  <Sigil seed={dna.fingerprint} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-2xl leading-tight">{artist.name}</p>
                    <p className="text-[15px] text-muted">{artist.movement}</p>
                  </div>
                </div>
                <div className="mt-auto flex gap-3 px-5 pb-5">
                  <Link href={`/dna/${dna.slug}`} className="btn-ghost flex-1">See the DNA</Link>
                  <Link href={`/draw?dna=${dna.slug}`} className="btn-primary flex-1">Draw</Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
