import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, drawings, dnas, dnaVersions } from "@/db";
import { getUser } from "@/lib/auth/session";
import { Sigil } from "@/components/sigil";
import { AutoRefresh } from "@/components/auto-refresh";

export const metadata = { title: "Drawing" };

export default async function DrawingPage({ params }: PageProps<"/draw/[id]">) {
  const { id } = await params;
  const user = await getUser();
  const [row] = await db.select({ d: drawings, n: dnas, fp: dnaVersions.fingerprint, v: dnaVersions.version })
    .from(drawings).innerJoin(dnas, eq(drawings.dnaId, dnas.id)).innerJoin(dnaVersions, eq(drawings.dnaVersionId, dnaVersions.id))
    .where(eq(drawings.id, id));
  if (!row || (!row.d.isPublic && user?.id !== row.d.userId && user?.id !== row.n.ownerId)) notFound();
  const { d, n } = row;
  const pending = d.status === "pending" || d.status === "generating";
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
      <AutoRefresh active={pending} interval={2000} />
      <div className="card flex min-h-[420px] items-center justify-center overflow-hidden">
        {d.status === "ready" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/media/drawing/${d.id}`} alt={d.prompt} className="w-full" />
        ) : d.status === "refused" ? (
          <div className="max-w-md space-y-4 p-10 text-center">
            <p className="eyebrow text-bad">Declined</p>
            <p className="font-serif text-3xl leading-snug">{d.verdict?.reason}</p>
            {!!d.verdict?.conflicts.length && <p className="text-sm text-muted">Conflicts with: {d.verdict.conflicts.join("; ")}</p>}
          </div>
        ) : d.status === "failed" ? (
          <p className="p-10 text-center text-bad">Generation failed. {d.error}</p>
        ) : (
          <div className="space-y-3 p-10 text-center">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-line border-t-accent" />
            <p className="text-muted">{d.status === "pending" ? "Asking whether the artist would make this..." : "Drawing in the artist's hand..."}</p>
            {d.verdict?.interpretation && <p className="mx-auto max-w-md text-sm italic text-faint">{d.verdict.interpretation}</p>}
          </div>
        )}
      </div>
      <aside className="space-y-6">
        <div className="flex items-center gap-4">
          <Sigil address={n.address} size={64} />
          <div className="min-w-0">
            <p className="font-serif text-3xl">{n.name}</p>
            <p className="text-sm text-muted">Style DNA of {n.artistName}</p>
          </div>
        </div>
        <dl className="space-y-3 text-sm">
          <div><dt className="label">Prompt</dt><dd>{d.prompt}</dd></div>
          {d.verdict?.verdict === "draw" && <div><dt className="label">As the artist would see it</dt><dd className="text-muted">{d.verdict.interpretation}</dd></div>}
          <div><dt className="label">DNA</dt><dd className="break-all font-mono text-xs text-muted">{n.address}</dd></div>
          <div><dt className="label">Strand</dt><dd className="font-mono text-xs text-muted">v{row.v} · {row.fp.slice(0, 24)}</dd></div>
          <div><dt className="label">Verification code</dt><dd className="font-mono text-xs text-muted">{d.code}</dd></div>
        </dl>
        {d.status === "ready" && (
          <div className="flex flex-wrap gap-3">
            <a href={`/api/media/drawing/${d.id}?download=1`} className="btn-primary">Download</a>
            <Link href={`/draw?dna=${n.slug}`} className="btn-ghost">Draw again</Link>
          </div>
        )}
        {d.status === "refused" && <Link href={`/draw?dna=${n.slug}`} className="btn-ghost">Try another subject</Link>}
        <p className="text-xs leading-relaxed text-faint">The credit band, an invisible watermark, embedded metadata and a registry entry tie this image to {n.artistName}. Anyone can check it at <Link href="/verify" className="underline">/verify</Link>.</p>
      </aside>
    </div>
  );
}
