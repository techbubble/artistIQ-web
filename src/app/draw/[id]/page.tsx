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
  const pending = d.status === "pending" || d.status === "generating" || d.status === "reviewing";
  const r = d.review;
  return (
    <div className="space-y-8">
      <AutoRefresh active={pending} interval={2000} />
      <Link href={user?.id === d.userId ? "/draw?tab=drawings" : "/draw"} className="text-[15px] text-muted hover:text-fg">&lsaquo; {user?.id === d.userId ? "Your drawings" : "Draw"}</Link>
      <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className={`card flex items-center justify-center self-start overflow-hidden ${d.status === "ready" ? "" : "min-h-[480px]"}`}>
          {d.status === "ready" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/media/drawing/${d.id}`} alt={d.prompt} className="w-full" />
          ) : d.status === "refused" ? (
            <div className="max-w-lg space-y-5 p-10 text-center">
              <p className="text-lg font-medium text-bad">Declined</p>
              <p className="font-serif text-3xl leading-snug">{d.verdict?.reason}</p>
              {!!d.verdict?.conflicts.length && <p className="text-[15px] text-muted">Conflicts with: {d.verdict.conflicts.join("; ")}</p>}
              <Link href={`/draw?dna=${n.slug}`} className="btn-primary btn-lg">Try another subject</Link>
            </div>
          ) : d.status === "failed" ? (
            <div className="space-y-5 p-10 text-center">
              <p className="text-lg font-medium text-bad">{r ? "Not released" : "Not drawn"}</p>
              <p className="text-[15px] text-muted">{d.error}</p>
              {r && (r.anomalies.length > 0 || r.violations.length > 0) && <p className="text-[15px] text-muted">Last attempt: {[...r.violations, ...r.anomalies].slice(0, 4).join("; ")}</p>}
              <Link href={`/draw?dna=${n.slug}`} className="btn-primary btn-lg">Try again</Link>
            </div>
          ) : (
            <div className="space-y-4 p-10 text-center">
              <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-line border-t-accent" />
              <p className="text-xl">{d.status === "pending" ? `Checking whether ${n.artistName} would make this...` : d.status === "reviewing" ? "Inspecting the result against the DNA..." : `Drawing in ${n.artistName}'s hand...`}</p>
              <p className="text-[15px] text-muted">{d.attempts > 1 ? "Fixing a defect in the first draft." : "Each drawing gets a quality check. Usually 30 to 60 seconds."}</p>
            </div>
          )}
        </div>
        <aside className="space-y-8">
          <div className="flex items-center gap-4">
            <Sigil seed={row.fp} size={64} />
            <div className="min-w-0">
              <p className="font-serif text-3xl leading-tight">{n.name}</p>
              {n.artistName !== n.name && <p className="text-[15px] text-muted">by {n.artistName}</p>}
            </div>
          </div>
          {d.status === "ready" && (
            <div className="flex flex-col gap-3">
              <a href={`/api/media/drawing/${d.id}?download=1`} className="btn-accent btn-lg">Download</a>
              <Link href={`/draw?dna=${n.slug}`} className="btn-ghost">Draw another</Link>
            </div>
          )}
          <dl className="space-y-5 text-[15px]">
            <div><dt className="label">You asked for</dt><dd>{d.prompt}</dd></div>
            {d.verdict?.verdict === "draw" && <div><dt className="label">How the artist approached it</dt><dd className="leading-relaxed text-muted">{d.verdict.interpretation}</dd></div>}
            {d.status === "ready" && r && (
              <div>
                <dt className="label">Quality check</dt>
                <dd className="space-y-1">
                  <p>Style match <span className="font-medium">{Math.round(r.styleMatch * 100)}%</span> · Matches request <span className="font-medium">{Math.round(r.promptMatch * 100)}%</span></p>
                  <p className="text-muted">{r.notes?.length ? `Minor notes: ${r.notes.join("; ")}` : "No defects found"}{r.attempt > 1 ? " · revised once" : ""}</p>
                </dd>
              </div>
            )}
            <div><dt className="label">Verification code</dt><dd className="font-mono text-muted">{d.code}</dd></div>
          </dl>
          <p className="text-sm leading-relaxed text-muted">The image carries {n.artistName}&apos;s DNA in a visible credit band and an invisible watermark. Anyone can check it on <Link href="/verify" className="underline">Verify</Link>.</p>
        </aside>
      </div>
    </div>
  );
}
