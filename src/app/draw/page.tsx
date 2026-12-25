import Link from "next/link";
import { desc, eq, or, and, isNotNull } from "drizzle-orm";
import { db, dnas, drawings } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { sigilSvg } from "@/lib/dna/identity";
import { DrawForm } from "./draw-form";

export const metadata = { title: "Draw" };
export const maxDuration = 300;

export default async function DrawPage({ searchParams }: PageProps<"/draw">) {
  const user = await requireUser("/draw");
  const { dna } = await searchParams;
  const [available, mine] = await Promise.all([
    db.select().from(dnas).where(and(isNotNull(dnas.currentVersionId), or(eq(dnas.visibility, "public"), eq(dnas.ownerId, user.id)))).orderBy(desc(dnas.updatedAt)).limit(200),
    db.select({ d: drawings, name: dnas.name, artistName: dnas.artistName }).from(drawings).innerJoin(dnas, eq(drawings.dnaId, dnas.id))
      .where(eq(drawings.userId, user.id)).orderBy(desc(drawings.createdAt)).limit(24),
  ]);
  const initial = typeof dna === "string" ? available.find((a) => a.slug === dna)?.name : undefined;
  return (
    <div className="space-y-12">
      <div className="space-y-3">
        <p className="eyebrow">Draw</p>
        <h1 className="font-serif text-6xl">Ask a DNA for a new work</h1>
        <p className="max-w-2xl text-muted">Name a public style DNA and describe a subject. It reimagines the request the way that artist would, or declines. Every result carries the artist&apos;s credit.</p>
      </div>
      <DrawForm initial={initial} options={available.map((a) => ({ slug: a.slug, name: a.name, artistName: a.artistName, address: a.address, sigil: sigilSvg(a.address, 28), mine: a.ownerId === user.id, visibility: a.visibility }))} />
      {mine.length > 0 && (
        <section className="space-y-4">
          <h2 className="eyebrow">Your drawings</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {mine.map(({ d, name, artistName }) => (
              <Link key={d.id} href={`/draw/${d.id}`} className="card group overflow-hidden transition hover:border-muted">
                <div className="flex aspect-square items-center justify-center bg-ink-3">
                  {d.status === "ready"
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={`/api/media/drawing/${d.id}?w=480`} alt={d.prompt} className="h-full w-full object-cover object-top" loading="lazy" />
                    : <span className={`text-xs uppercase tracking-wider ${d.status === "refused" || d.status === "failed" ? "text-bad" : "text-warn"}`}>{d.status}</span>}
                </div>
                <div className="space-y-0.5 p-3">
                  <p className="truncate text-sm">{d.prompt}</p>
                  <p className="truncate text-xs text-muted">{name} · {artistName}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
