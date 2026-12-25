import Link from "next/link";
import { getSiteStats } from "@/lib/stats";

const fmt = (n: number) => n.toLocaleString("en-US");

export async function SiteStats() {
  const s = await getSiteStats().catch(() => null);
  if (!s) return null;
  const items = [
    { label: "DNAs learned", value: s.dnas, sub: s.dnasWeek ? `+${fmt(s.dnasWeek)} this week` : null },
    { label: "Public DNAs", value: s.publicDnas, sub: null },
    { label: "Artists", value: s.artists, sub: null },
    { label: "Artworks studied", value: s.artworks, sub: null },
    { label: "Drawings made", value: s.drawings, sub: s.drawingsWeek ? `+${fmt(s.drawingsWeek)} this week` : null },
    { label: "Requests declined", value: s.declined, sub: "the artist would never" },
    { label: "Credits confirmed", value: s.confirmed, sub: "on Verify" },
  ];
  return (
    <section className="space-y-6">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4 lg:grid-cols-7 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
        {items.map((i) => (
          <div key={i.label} className="space-y-1 bg-surface p-5">
            <p className="text-4xl font-semibold leading-none tracking-tight tabular-nums">{fmt(i.value)}</p>
            <p className="text-[15px] text-fg">{i.label}</p>
            {i.sub && <p className="text-sm text-muted">{i.sub}</p>}
          </div>
        ))}
      </div>
      {s.top.length > 0 && (
        <p className="text-[15px] text-muted">
          Most drawn with:{" "}
          {s.top.map((t, i) => (
            <span key={t.slug}>
              {i > 0 && " · "}
              <Link href={`/dna/${t.slug}`} className="text-fg hover:text-accent">{t.name}</Link> ({fmt(t.drawings)})
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
