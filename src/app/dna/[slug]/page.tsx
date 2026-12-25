import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db, dnas, dnaVersions, drawings } from "@/db";
import { Sigil } from "@/components/sigil";
import { Copy } from "@/components/copy";
import { StrandView } from "@/components/strand-view";

export default async function PublicDna({ params }: PageProps<"/dna/[slug]">) {
  const { slug } = await params;
  const [dna] = await db.select().from(dnas).where(and(eq(dnas.slug, slug), eq(dnas.visibility, "public")));
  if (!dna?.currentVersionId) notFound();
  const [[v], recent] = await Promise.all([
    db.select().from(dnaVersions).where(eq(dnaVersions.id, dna.currentVersionId)),
    db.select().from(drawings).where(and(eq(drawings.dnaId, dna.id), eq(drawings.status, "ready"), eq(drawings.isPublic, true))).orderBy(desc(drawings.createdAt)).limit(12),
  ]);
  return (
    <div className="space-y-12">
      <section className="flex flex-wrap items-center gap-6">
        <Sigil address={dna.address} size={112} />
        <div className="flex-1 space-y-1">
          <p className="eyebrow">Public style DNA · v{v.version}</p>
          <h1 className="font-serif text-6xl">{dna.name}</h1>
          <p className="text-muted">by <span className="text-paper">{dna.artistName}</span></p>
          <Copy text={dna.address} />
        </div>
        <Link href={`/draw?dna=${dna.slug}`} className="btn-primary">Draw with this DNA</Link>
      </section>
      <div className="card p-7"><StrandView strand={v.strand} showPrompt={false} /></div>
      {recent.length > 0 && (
        <section className="space-y-4">
          <h2 className="eyebrow">Recent drawings</h2>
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
