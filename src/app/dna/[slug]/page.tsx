import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db, dnas, dnaVersions, drawings, artworks } from "@/db";
import { Findings } from "@/components/findings";
import { getDemoArtist } from "@/lib/demo";
import { isMinted } from "@/lib/dna/identity";
import { Sigil } from "@/components/sigil";
import { Copy } from "@/components/copy";
import { StrandView } from "@/components/strand-view";

export async function generateMetadata({ params }: PageProps<"/dna/[slug]">) {
  const { slug } = await params;
  const [dna] = await db.select({ name: dnas.name, artistName: dnas.artistName }).from(dnas).where(and(eq(dnas.slug, slug), eq(dnas.visibility, "public")));
  if (!dna) return { title: "Not found" };
  return { title: dna.name, description: dna.artistName !== dna.name ? `${dna.name}, a style DNA by ${dna.artistName}` : `The style DNA of ${dna.name}` };
}

export default async function PublicDna({ params }: PageProps<"/dna/[slug]">) {
  const { slug } = await params;
  const [dna] = await db.select().from(dnas).where(and(eq(dnas.slug, slug), eq(dnas.visibility, "public")));
  if (!dna?.currentVersionId) notFound();
  const demo = dna.demoArtist ? getDemoArtist(dna.demoArtist) : null;
  const [[v], recent, works] = await Promise.all([
    db.select().from(dnaVersions).where(eq(dnaVersions.id, dna.currentVersionId)),
    db.select().from(drawings).where(and(eq(drawings.dnaId, dna.id), eq(drawings.status, "ready"), eq(drawings.isPublic, true))).orderBy(desc(drawings.createdAt)).limit(12),
    demo ? db.select().from(artworks).where(eq(artworks.dnaId, dna.id)) : Promise.resolve([]),
  ]);
  return (
    <div className="space-y-12">
      <section className="flex flex-col gap-5 border-b border-line pb-8 sm:flex-row sm:items-center sm:gap-6">
        <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-6">
          <Sigil seed={v.fingerprint} size={80} />
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="h-page">{dna.name}</h1>
            {dna.artistName !== dna.name && <p className="text-lg text-muted">by <span className="text-fg">{dna.artistName}</span></p>}
            {isMinted(dna.address) && <Copy text={dna.address} />}
          </div>
        </div>
        <Link href={`/draw?dna=${dna.slug}`} className="btn-accent btn-lg w-full sm:w-auto">Draw with this DNA</Link>
      </section>
      {demo && (
        <p className="text-lg text-muted">Demo DNA learned from {works.length} public-domain works by {demo.name} ({demo.lifespan}) on Wikimedia Commons.</p>
      )}
      <div className="card p-8"><StrandView strand={v.strand} showPrompt={false} /></div>
      {demo && <Findings works={works} />}
      {recent.length > 0 && (
        <section className="space-y-4">
          <h2 className="h-section">Recent drawings</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {recent.map((d) => (
              <Link key={d.id} href={`/draw/${d.id}`} className="overflow-hidden rounded-xl border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/media/drawing/${d.id}?w=480`} alt={d.prompt} className="aspect-square w-full object-cover object-top" loading="lazy" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
