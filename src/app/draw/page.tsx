import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, dnas, drawings } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { drawableDnaCards } from "@/lib/dna/cards";
import { PageHeader } from "@/components/page-header";
import { DrawForm } from "./draw-form";

export const metadata = { title: "Draw" };
export const maxDuration = 300;

const STATUS: Record<string, string> = { pending: "Checking", generating: "Drawing", reviewing: "Inspecting", refused: "Declined", failed: "Not released", ready: "Ready" };

export default async function DrawPage({ searchParams }: PageProps<"/draw">) {
  const user = await requireUser("/draw");
  const { dna } = await searchParams;
  const [cards, mine] = await Promise.all([
    drawableDnaCards(user.id),
    db.select({ d: drawings, name: dnas.name }).from(drawings).innerJoin(dnas, eq(drawings.dnaId, dnas.id))
      .where(eq(drawings.userId, user.id)).orderBy(desc(drawings.createdAt)).limit(24),
  ]);
  const initial = typeof dna === "string" && cards.some((c) => c.slug === dna) ? dna : undefined;
  return (
    <div className="space-y-14">
      {!initial && <PageHeader title="Draw" description="Pick a DNA, yours or a public one. Then describe what to draw." />}
      <DrawForm cards={cards} initial={initial} />
      {mine.length > 0 && (
        <section className="space-y-5 border-t border-line pt-12">
          <h2 className="h-section">Your drawings</h2>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {mine.map(({ d, name }) => (
              <Link key={d.id} href={`/draw/${d.id}`} className="card group overflow-hidden transition hover:border-fg/30">
                <div className="flex aspect-square items-center justify-center bg-surface-2">
                  {d.status === "ready"
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={`/api/media/drawing/${d.id}?w=480`} alt={d.prompt} className="h-full w-full object-cover object-top" />
                    : <span className={`text-[15px] font-medium ${d.status === "refused" || d.status === "failed" ? "text-bad" : "text-warn"}`}>{STATUS[d.status]}</span>}
                </div>
                <div className="space-y-0.5 p-4">
                  <p className="truncate text-[15px]">{d.prompt}</p>
                  <p className="truncate text-sm text-muted">{name}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
