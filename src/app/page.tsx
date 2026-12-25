import Link from "next/link";
import { DEMO_ARTISTS } from "@/lib/demo";
import { getDemoDnas } from "@/lib/demo/seed";
import { SiteStats } from "@/components/site-stats";

export default async function Home() {
  const demoDnas = await getDemoDnas().catch(() => []);
  const slugOf = new Map(demoDnas.map((d) => [d.demoArtist, d.slug]));
  return (
    <div className="space-y-12">
      <section className="space-y-7 pt-4">
        <h1 className="font-serif text-6xl leading-[1.02] tracking-tight sm:text-7xl">
          Discover your <span className="italic text-accent">art DNA</span>.
        </h1>
        <p className="text-xl leading-relaxed text-muted">
          artistIQ learns an artist&apos;s hand from their work and distills it into a named DNA that can be private or public. New drawings made from it stay within what the artist would make.
        </p>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="card flex flex-col gap-4 p-8">
          <h2 className="h-section">Learn</h2>
          <p className="flex-1 text-lg leading-relaxed text-muted">Upload a body of your work. It studies every piece and distills your style into a named DNA. Finesse it in plain words, and keep it private or make it public.</p>
          <Link href="/learn" className="btn-primary self-start">Start learning</Link>
        </div>
        <div className="card flex flex-col gap-4 p-8">
          <h2 className="h-section">Draw</h2>
          <p className="flex-1 text-lg leading-relaxed text-muted">Draw with your own DNA or any public one. Describe a subject; it draws it the way that artist would, or declines if the artist would never make it.</p>
          <Link href="/draw" className="btn-primary self-start">Start drawing</Link>
        </div>
      </section>

      <SiteStats />

      <section className="space-y-6 pt-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <h2 className="h-section">Demo</h2>
            <p className="text-lg text-muted">{DEMO_ARTISTS.length} artists, already learned from their public-domain works. Pick one to draw with it now.</p>
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_ARTISTS.map((a) => {
            const slug = slugOf.get(a.slug);
            return (
              <Link key={a.slug} href={slug ? `/draw?dna=${slug}` : "/draw"} className="card group overflow-hidden transition hover:border-fg/30">
                <div className="flex h-40 gap-px overflow-hidden bg-line">
                  {a.works.slice(0, 3).map((w) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={w.file} src={w.file} alt="" className="h-full min-w-0 flex-1 object-cover" />
                  ))}
                </div>
                <div className="flex items-center justify-between gap-3 p-5">
                  <div className="min-w-0">
                    <p className="truncate font-serif text-2xl">{a.name}</p>
                    <p className="text-[15px] text-muted">{a.movement}</p>
                  </div>
                  <span className="btn-ghost !h-10 shrink-0 group-hover:border-fg/40">Draw</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
