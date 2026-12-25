import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, dnas, artworks } from "@/db";
import { requireArtist } from "@/lib/auth/session";
import { DEMO_ARTISTS } from "@/lib/demo";
import { Sigil } from "@/components/sigil";
import { NewDnaForm } from "./new-dna-form";

export const metadata = { title: "Learn" };
export const maxDuration = 300;

const STATUS: Record<string, string> = { draft: "Draft", building: "Learning", refining: "Refining", ready: "Ready", failed: "Failed" };

export default async function LearnPage() {
  const user = await requireArtist("/learn");
  const rows = await db.select({
    dna: dnas,
    works: sql<number>`(select count(*) from ${artworks} where ${artworks.dnaId} = ${dnas.id})`.mapWith(Number),
  }).from(dnas).where(eq(dnas.ownerId, user.id)).orderBy(desc(dnas.updatedAt));

  return (
    <div className="space-y-14">
      <div className="space-y-3">
        <p className="eyebrow">Learn</p>
        <h1 className="font-serif text-6xl">Your style DNA</h1>
        <p className="max-w-2xl text-muted">
          Show it a body of work: at least six pieces that are unmistakably yours. It measures and studies each one, then writes a DNA you can name, finesse and publish.
        </p>
      </div>

      <NewDnaForm demos={DEMO_ARTISTS.map((a) => ({ slug: a.slug, name: a.name, movement: a.movement, lifespan: a.lifespan, blurb: a.blurb, count: a.works.length, thumbs: a.works.slice(0, 5).map((w) => w.file) }))} />

      {rows.length > 0 && (
        <section className="space-y-4">
          <h2 className="eyebrow">Your DNAs</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map(({ dna, works }) => (
              <Link key={dna.id} href={`/learn/${dna.id}`} className="card flex items-center gap-4 p-5 transition hover:border-muted">
                <Sigil address={dna.address} size={56} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif text-2xl">{dna.name}</p>
                  <p className="truncate text-xs text-muted">{dna.artistName} · {works} works</p>
                </div>
                <div className="flex flex-col items-end gap-1 text-xs">
                  <span className={dna.status === "ready" ? "text-ok" : dna.status === "failed" ? "text-bad" : "text-warn"}>{STATUS[dna.status]}</span>
                  <span className="text-faint">{dna.visibility}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
